from typing import TypedDict, Optional
from langgraph.graph import StateGraph, END
from app.agents.state import ElderCareState  # ← from state.py now
from app.agents.analyze_agent import analyze_node
from app.agents.router_agent import router_node, route_condition
from app.agents.emergency_agent import emergency_node, monitor_node, normal_node

class ElderCareState(TypedDict):
    session_id: str
    frame_b64: str
    analysis_result: Optional[dict]
    routing_decision: Optional[str]
    alert_sent: bool
    error: Optional[str]

def build_graph():
    graph = StateGraph(ElderCareState)
    
    # Add all nodes
    graph.add_node("analyze", analyze_node)
    graph.add_node("router", router_node)
    graph.add_node("emergency", emergency_node)
    graph.add_node("monitor", monitor_node)
    graph.add_node("normal", normal_node)
    
    # Entry point
    graph.set_entry_point("analyze")
    
    # Edges
    graph.add_edge("analyze", "router")
    
    # Conditional routing from router
    graph.add_conditional_edges(
        "router",
        route_condition,
        {
            "emergency": "emergency",
            "monitor": "monitor",
            "normal": "normal"
        }
    )
    
    # All terminal nodes go to END
    graph.add_edge("emergency", END)
    graph.add_edge("monitor", END)
    graph.add_edge("normal", END)
    
    return graph.compile()

# Singleton graph instance
eldercare_graph = build_graph()