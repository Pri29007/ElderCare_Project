from app.agents.state import ElderCareState

def router_node(state: ElderCareState) -> ElderCareState:
    """
    Node 2: Decide what to do based on analysis result.
    
    Routing logic:
    - confidence > 0.75 + high/critical urgency → emergency
    - confidence 0.4-0.75 OR low urgency → monitor (watch more frames)
    - confidence < 0.4 → normal (false alarm)
    """
    result = state.get("analysis_result")
    
    if not result or state.get("error"):
        print("[RouterAgent] No result or error — routing to normal")
        return {**state, "routing_decision": "normal"}
    
    distress = result.get("distress_detected", False)
    confidence = result.get("confidence", 0.0)
    urgency = result.get("urgency", "none")
    
    print(f"[RouterAgent] distress={distress}, confidence={confidence}, urgency={urgency}")
    
    if distress and confidence > 0.5 and urgency in ["high", "critical"]:
        decision = "emergency"
    elif distress and confidence> 0.3:
        decision = "monitor"
    else:
        decision = "normal"
    
    print(f"[RouterAgent] Decision: {decision}")
    return {**state, "routing_decision": decision}

def route_condition(state: ElderCareState) -> str:
    """LangGraph conditional edge — returns which node to go to next"""
    return state.get("routing_decision", "normal")