import { io } from 'socket.io-client';

// 'http://localhost:3001' is our backend server
// export const socket = io('http://localhost:1557', {
//   autoConnect: false // We will connect manually upon login or loading leaderboard
// });
const serverURL = "https://codexcelerate-n3xo.onrender.com"
export const socket = io(serverURL, {
  autoConnect: false // We will connect manually upon login or loading leaderboard
});
