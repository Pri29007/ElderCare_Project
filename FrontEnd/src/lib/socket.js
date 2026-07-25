import { io } from 'socket.io-client'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

export const socket = io(BACKEND_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
})

export const connectSocket = (room = 'default') => {
  socket.connect()
  socket.emit('join_room', { room })
}

export const disconnectSocket = () => {
  socket.disconnect()
}