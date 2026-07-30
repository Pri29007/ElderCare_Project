import { create } from 'zustand'

export const useStreamStore = create((set) => ({
  isStreaming: false,
  sessionId: null,
  motionScore: 0,
  isAnalyzing: false,
  lastAnalysis: null,
  wsConnection: null,
  connectionStatus: 'disconnected',

  setStreaming: (val) => set({ isStreaming: val }),
  setSessionId: (id) => set({ sessionId: id }),
  setMotionScore: (score) => set({ motionScore: score }),
  setAnalyzing: (val) => set({ isAnalyzing: val }),
  setLastAnalysis: (result) => set({ lastAnalysis: result }),
  setWsConnection: (ws) => set({ wsConnection: ws }),
  setConnectionStatus: (status) => set({ connectionStatus: status })
}))