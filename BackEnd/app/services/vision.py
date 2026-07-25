import base64
import json
import io
import httpx
import PIL.Image
from app.core.config import settings

DISTRESS_PROMPT = """
You are a medical emergency detection system for elderly care monitoring.

TASK: Look at this image and determine if an elderly person needs help.

STEP 1 - What do you see in the image? Describe the scene briefly.

STEP 2 - Is there a human body or body parts visible? Even partially?

STEP 3 - Check for these emergency signs:
- Body is horizontal / lying on floor → FALL (confidence 0.85+)
- Person at floor level or lower than normal → FALL (confidence 0.75+)  
- Person slumped, leaning heavily, or in abnormal position → DISTRESS (confidence 0.7+)
- Person appears motionless for extended time → DISTRESS (confidence 0.65+)
- Normal sitting, standing, walking → NORMAL (confidence 0.9)
- No person visible → NORMAL (confidence 0.1)

CRITICAL RULES:
- NEVER return confidence as 0.0 — always give a real estimate
- If you see a person lying flat → confidence must be above 0.8
- If unsure but something looks wrong → confidence 0.5, distress_detected true
- Empty room → distress_detected false, confidence 0.95, urgency none

Respond ONLY with this JSON, no other text:
{
  "distress_detected": false,
  "confidence": 0.85,
  "distress_type": "normal",
  "description": "one sentence of what you see",
  "urgency": "none"
}
"""

def clean_base64(b64_string: str) -> str:
    if "," in b64_string:
        return b64_string.split(",")[1]
    return b64_string

# Vision models to try in order - free tier on OpenRouter
VISION_MODELS = [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "qwen/qwen2.5-vl-32b-instruct:free",
    "moonshotai/kimi-vl-a3b-thinking:free",
]

async def analyze_with_openrouter(frame_b64: str) -> dict:
    """Try multiple free vision models via OpenRouter"""
    clean = clean_base64(frame_b64)
    
    for model in VISION_MODELS:
        try:
            async with httpx.AsyncClient(timeout=30) as client:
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
                                        "text": DISTRESS_PROMPT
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
                    print(f"Model {model} failed: {data['error']}")
                    continue
                
                content = data["choices"][0]["message"]["content"].strip()
                
                # Strip markdown if present
                if "```json" in content:
                    content = content.split("```json")[1].split("```")[0]
                elif "```" in content:
                    content = content.split("```")[1].split("```")[0]
                
                result = json.loads(content.strip())
                print(f"Analysis by {model}: {result['distress_type']}")
                print(f"Full resopnse: {json.dumps(result,indent=2)}")
                return result
                
        except Exception as e:
            print(f"Model {model} error: {e}")
            continue
    
    return None

async def analyze_frame(frame_b64: str, use_fallback: bool = False) -> dict:
    result = await analyze_with_openrouter(frame_b64)
    
    return result or {
        "distress_detected": False,
        "confidence": 0.0,
        "distress_type": "unclear",
        "description": "All models unavailable",
        "urgency": "none"
    }