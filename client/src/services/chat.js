// client/src/services/chat.js
import api from '../api/axios';

export const listPeers   = () => api.get('/chat/peers').then(r => r.data);
export const historyWith = (peerId, limit = 50) =>
  api.get(`/chat/history/${peerId}`, { params: { limit } }).then(r => r.data);
export const sendMessage = (to, text) => api.post('/chat/send', { to, text }).then(r => r.data);

export const sendVoice = async (to, blob, durationMs) => {
  const fd = new FormData();
  fd.append('to', to);
  if (durationMs) fd.append('durationMs', String(Math.round(durationMs)));
  // Guess a filename + type; MediaRecorder usually uses audio/webm
  fd.append('audio', new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || 'audio/webm' }));
  const res = await api.post('/chat/send-audio', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data;
};
