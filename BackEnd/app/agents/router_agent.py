from app.agents.state import ElderCareState

def router_node(state: ElderCareState) -> ElderCareState:
    result = state.get("analysis_result")
    
    if not result or state.get("error"):
        return {**state, "routing_decision": "normal"}
    
    distress = result.get("distress_detected", False)
    confidence = result.get("confidence", 0.0)
    urgency = result.get("urgency", "none")
    distress_type = result.get("distress_type", "normal")
    
    print(f"[RouterAgent] distress={distress}, confidence={confidence}, urgency={urgency}, type={distress_type}")
    
    # HIGH PRIORITY TYPES — always emergency regardless of urgency field
    critical_types = ["fall", "unconscious", "chest_pain", "motionless"]
    
    if distress and distress_type in critical_types and confidence >= 0.7:
        decision = "emergency"
    elif distress and confidence >= 0.5:
        decision = "monitor"
    else:
        decision = "normal"
    
    print(f"[RouterAgent] Decision: {decision}")
    return {**state, "routing_decision": decision}

def route_condition(state: ElderCareState) -> str:
    return state.get("routing_decision", "normal")