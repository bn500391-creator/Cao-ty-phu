import { useEffect } from 'react';
import { Board2D } from './components/Board2D';
import { GameHUD } from './components/GameHUD';
import { HomeAndLobby } from './components/HomeAndLobby';
import { useGameStore } from './store/useGameStore';
import { BoardScene } from './three/BoardScene';

export function App() {
  const connect = useGameStore((s) => s.connect);
  const room = useGameStore((s) => s.room);
  const boardView = useGameStore((s) => s.boardView);

  useEffect(() => {
    connect();
  }, [connect]);

  if (!room || room.status === 'lobby') {
    return <HomeAndLobby />;
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-gradient-to-b from-[#6CC2F3] via-[#9AD9FA] to-[#CBEBFB]">
      {boardView === '2d' ? <Board2D room={room} /> : <BoardScene room={room} />}
      <GameHUD />
    </div>
  );
}

export default App;
