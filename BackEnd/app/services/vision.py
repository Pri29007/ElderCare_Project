import base64
import json
import asyncio
import httpx
from app.core.config import settings

DISTRESS_PROMPT_TEMPLATE = """
You are a medical emergency detection system for elderly care monitoring.

{patient_context}

{history_context}

TASK: Analyze this camera frame for signs of distress.

STEP 1: What do you see? Describe briefly.
STEP 2: Is a human body or body parts visible?
STEP 3: Check for emergency signs:
- Body horizontal or at floor level → FALL (confidence 0.85+)
- Person slumped or in unnatural posture → DISTRESS (confidence 0.7+)
- Person appears motionless → DISTRESS (confidence 0.65+)
- Normal activity → NORMAL (confidence 0.9)
- No person visible → NORMAL (confidence 0.95)

CRITICAL RULES:
- NEVER return confidence as 0.0 — always give a real estimate
- Person lying flat → confidence must be above 0.8
- If patient has known conditions, factor them into urgency
- Better to flag false alarm than miss real emergency

Respond ONLY with this JSON, no other text:
{{
  "distress_detected": false,
  "confidence": 0.85,
  "distress_type": "normal",
  "description": "one sentence of what you see",
  "urgency": "none"
}}

distress_type options: fall, chest_pain, unconscious, motionless, normal, unclear
urgency options: none, low, high, critical
"""

VISION_MODELS = [
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "google/gemma-4-31b-it:free",
    "qwen/qwen2.5-vl-32b-instruct:free",
    "moonshotai/kimi-vl-a3b-thinking:free",
]

def clean_base64(b64_string: str) -> str:
    if "," in b64_string:
        return b64_string.split(",")[1]
    return b64_string

async def analyze_with_openrouter(frame_b64: str, prompt: str) -> dict:
    clean = clean_base64(frame_b64)

    for model in VISION_MODELS:
        for attempt in range(2):
            try:
                async with httpx.AsyncClient(timeout=25) as client:
                    response = await client.post(
                        "https://openrouter.ai/api/v1/chat/completions",
                        headers={
                            "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
                            "HTTP-Referer": "http://localhost:5173",
                            "X-Title": "ElderCare AI",
                            "Content-Type": "application/json"
                        },
                        json={
                            "model": model,
                            "messages": [
                                {
                                    "role": "user",
                                    "content": [
                                        {
                                            "type": "image_url",
                                            "image_url": {
                                                "url": f"data:image/jpeg;base64,{clean}"
                                            }
                                        },
                                        {
                                            "type": "text",
                                            "text": prompt
                                        }
                                    ]
                                }
                            ],
                            "max_tokens": 300,
                            "temperature": 0.1
                        }
                    )

                    data = response.json()

                    if "error" in data:
                        msg = data['error'].get('message', '')[:80]
                        print(f"Model {model} attempt {attempt+1} failed: {msg}")
                        if attempt == 0:
                            await asyncio.sleep(1)
                        continue

                    content = data["choices"][0]["message"]["content"].strip()

                    if "```json" in content:
                        content = content.split("```json")[1].split("```")[0]
                    elif "```" in content:
                        content = content.split("```")[1].split("```")[0]

                    result = json.loads(content.strip())
                    print(f"Analysis by {model}: {result['distress_type']}")
                    print(f"Full resopnse: {json.dumps(result, indent=2)}")
                    return result

            except asyncio.TimeoutError:
                print(f"Model {model} timed out on attempt {attempt+1}")
                continue
            except Exception as e:
                print(f"Model {model} error: {e}")
                break

    return None

async def analyze_frame(frame_b64: str) -> dict:
    from app.services.rag import get_patient_context, get_alert_history_context

    patient_context = await get_patient_context()
    history_context = await get_alert_history_context()

    prompt = DISTRESS_PROMPT_TEMPLATE.format(
        patient_context=patient_context if patient_context
            else "No patient context available.",
        history_context=history_context if history_context else ""
    )

    result = await analyze_with_openrouter(frame_b64, prompt)

    if result:
        if result.get("distress_detected") and result.get("confidence", 0) == 0.0:
            result["confidence"] = 0.7
            print("[ConfidenceFix] Distress with 0.0 confidence — corrected to 0.7")
        if not result.get("distress_detected") and result.get("confidence", 0) == 0.0:
            result["confidence"] = 0.9
            print("[ConfidenceFix] Normal with 0.0 confidence — corrected to 0.9")

    return result or {
        "distress_detected": False,
        "confidence": 0.9,
        "distress_type": "normal",
        "description": "Analysis unavailable",
        "urgency": "none"
    }