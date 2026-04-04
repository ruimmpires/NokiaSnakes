import { useEffect, useRef, useState, useCallback } from 'react';
import { auth, db, signInWithGoogle, logout } from './firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  serverTimestamp 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, LogIn, LogOut, Play, RotateCcw, User, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const GAME_SPEED = 150;

type Point = { x: number; y: number };

export default function App() {
  const [user] = useAuthState(auth);
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highScores, setHighScores] = useState<any[]>([]);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const gameLoopRef = useRef<number | null>(null);
  const lastDirectionRef = useRef<Point>(INITIAL_DIRECTION);

  // --- Fetch High Scores ---
  useEffect(() => {
    const q = query(collection(db, 'scores'), orderBy('score', 'desc'), limit(5));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const scores = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setHighScores(scores);
    });
    return () => unsubscribe();
  }, []);

  // --- Game Logic ---
  const generateFood = useCallback((currentSnake: Point[]) => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      if (!currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
        break;
      }
    }
    setFood(newFood);
  }, []);

  const moveSnake = useCallback(() => {
    setSnake(prevSnake => {
      const head = { 
        x: prevSnake[0].x + direction.x, 
        y: prevSnake[0].y + direction.y 
      };

      // Wall collision
      if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
        handleGameOver();
        return prevSnake;
      }

      // Self collision
      if (prevSnake.some(segment => segment.x === head.x && segment.y === head.y)) {
        handleGameOver();
        return prevSnake;
      }

      const newSnake = [head, ...prevSnake];

      // Food collision
      if (head.x === food.x && head.y === food.y) {
        setScore(s => s + 10);
        generateFood(newSnake);
      } else {
        newSnake.pop();
      }

      lastDirectionRef.current = direction;
      return newSnake;
    });
  }, [direction, food, generateFood]);

  const handleGameOver = async () => {
    setIsGameOver(true);
    setIsGameStarted(false);
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);

    if (user && score > 0) {
      try {
        await addDoc(collection(db, 'scores'), {
          userId: user.uid,
          userName: user.displayName || 'Anonymous',
          score: score,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Error saving score:", error);
      }
    }
  };

  const startGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    setScore(0);
    setIsGameOver(false);
    setIsGameStarted(true);
    generateFood(INITIAL_SNAKE);
  };

  useEffect(() => {
    if (isGameStarted && !isGameOver) {
      gameLoopRef.current = window.setInterval(moveSnake, GAME_SPEED);
    } else {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    }
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [isGameStarted, isGameOver, moveSnake]);

  // --- Input Handling ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp':
          if (lastDirectionRef.current.y !== 1) setDirection({ x: 0, y: -1 });
          break;
        case 'ArrowDown':
          if (lastDirectionRef.current.y !== -1) setDirection({ x: 0, y: 1 });
          break;
        case 'ArrowLeft':
          if (lastDirectionRef.current.x !== 1) setDirection({ x: -1, y: 0 });
          break;
        case 'ArrowRight':
          if (lastDirectionRef.current.x !== -1) setDirection({ x: 1, y: 0 });
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col items-center justify-center p-4 font-retro">
      {/* Nokia 3310 Frame */}
      <div className="relative bg-[#a5b1c2] w-[340px] h-[640px] rounded-[60px] border-[10px] border-[#778ca3] shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col items-center pt-14 pb-10 px-8 overflow-hidden">
        
        {/* Screen Bezel */}
        <div className="bg-[#4b6584] w-full h-[260px] rounded-2xl p-3 border-4 border-[#2d3436] shadow-inner relative">
          
          {/* Game Screen (Monochrome Green) */}
          <div className="bg-[#95afc0] w-full h-full rounded-sm border-2 border-[#2d3436] relative overflow-hidden flex flex-col shadow-[inset_0_0_10px_rgba(0,0,0,0.2)]">
            
            {/* Status Bar */}
            <div className="flex justify-between items-center px-2 py-1.5 border-b-2 border-[#2d3436] text-[8px] text-[#2d3436] font-bold">
              <span className="truncate max-w-[80px]">{user ? user.displayName?.split(' ')[0].toUpperCase() : 'GUEST'}</span>
              <span>{score.toString().padStart(4, '0')}</span>
            </div>

            {/* Game Area */}
            <div className="flex-1 relative">
              {!isGameStarted && !isGameOver && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                  <h1 className="text-xl font-black text-[#2d3436] mb-6 tracking-widest animate-pulse">SNAKE</h1>
                  {!user ? (
                    <button 
                      onClick={signInWithGoogle}
                      className="bg-[#2d3436] text-[#95afc0] px-3 py-2 rounded text-[7px] font-bold flex items-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
                    >
                      <LogIn size={10} /> LOGIN TO PLAY
                    </button>
                  ) : (
                    <button 
                      onClick={startGame}
                      className="bg-[#2d3436] text-[#95afc0] px-4 py-2 rounded text-[8px] font-bold flex items-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
                    >
                      <Play size={10} fill="currentColor" /> START GAME
                    </button>
                  )}
                </div>
              )}

              {isGameStarted && (
                <div className="grid grid-cols-20 grid-rows-20 w-full h-full">
                  {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
                    const x = i % GRID_SIZE;
                    const y = Math.floor(i / GRID_SIZE);
                    const isSnake = snake.some(s => s.x === x && s.y === y);
                    const isFood = food.x === x && food.y === y;
                    const isHead = snake[0].x === x && snake[0].y === y;

                    return (
                      <div 
                        key={i} 
                        className={`w-full h-full ${
                          isHead ? 'bg-[#2d3436]' : 
                          isSnake ? 'bg-[#2d3436]/80' : 
                          isFood ? 'bg-[#2d3436] animate-pulse' : 'border-[0.2px] border-[#2d3436]/5'
                        }`}
                      />
                    );
                  })}
                </div>
              )}

              {isGameOver && (
                <div className="absolute inset-0 bg-[#95afc0]/95 flex flex-col items-center justify-center text-center p-4 z-10">
                  <h2 className="text-sm font-black text-[#2d3436] mb-3">GAME OVER</h2>
                  <p className="text-[10px] font-bold text-[#2d3436] mb-6">SCORE: {score}</p>
                  <button 
                    onClick={startGame}
                    className="bg-[#2d3436] text-[#95afc0] px-4 py-2 rounded text-[8px] font-bold flex items-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
                  >
                    <RotateCcw size={10} /> TRY AGAIN
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Nokia Logo */}
        <div className="my-6 text-[#4b6584] font-black tracking-[0.3em] text-[10px]">NOKIA</div>

        {/* Keypad */}
        <div className="flex-1 w-full grid grid-cols-3 gap-6 px-4">
          <div />
          <button 
            onClick={() => lastDirectionRef.current.y !== 1 && setDirection({ x: 0, y: -1 })}
            className="w-14 h-14 bg-[#d1d8e0] rounded-full border-b-4 border-[#a5b1c2] active:translate-y-1 active:border-b-0 flex items-center justify-center shadow-lg mx-auto transition-all"
          >
            <ChevronUp className="text-[#4b6584]" size={24} strokeWidth={3} />
          </button>
          <div />

          <button 
            onClick={() => lastDirectionRef.current.x !== 1 && setDirection({ x: -1, y: 0 })}
            className="w-14 h-14 bg-[#d1d8e0] rounded-full border-b-4 border-[#a5b1c2] active:translate-y-1 active:border-b-0 flex items-center justify-center shadow-lg mx-auto transition-all"
          >
            <ChevronLeft className="text-[#4b6584]" size={24} strokeWidth={3} />
          </button>
          <div className="w-14 h-14 bg-[#778ca3] rounded-full border-b-4 border-[#4b6584] flex items-center justify-center shadow-inner mx-auto" />
          <button 
            onClick={() => lastDirectionRef.current.x !== -1 && setDirection({ x: 1, y: 0 })}
            className="w-14 h-14 bg-[#d1d8e0] rounded-full border-b-4 border-[#a5b1c2] active:translate-y-1 active:border-b-0 flex items-center justify-center shadow-lg mx-auto transition-all"
          >
            <ChevronRight className="text-[#4b6584]" size={24} strokeWidth={3} />
          </button>

          <div />
          <button 
            onClick={() => lastDirectionRef.current.y !== -1 && setDirection({ x: 0, y: 1 })}
            className="w-14 h-14 bg-[#d1d8e0] rounded-full border-b-4 border-[#a5b1c2] active:translate-y-1 active:border-b-0 flex items-center justify-center shadow-lg mx-auto transition-all"
          >
            <ChevronDown className="text-[#4b6584]" size={24} strokeWidth={3} />
          </button>
          <div />
        </div>

        {/* Bottom Bar */}
        <div className="w-full flex justify-between items-center mt-6 px-4">
          {user && (
            <button 
              onClick={logout}
              className="text-[#4b6584] hover:text-[#2d3436] transition-colors p-2"
              title="Logout"
            >
              <LogOut size={24} />
            </button>
          )}
          <div className="flex gap-6">
            <button className="text-[#4b6584] hover:text-[#2d3436] transition-colors p-2">
              <Trophy size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* Leaderboard */}
      <div className="mt-12 w-full max-w-md bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 shadow-2xl">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-3 bg-yellow-400/20 rounded-2xl">
            <Trophy className="text-yellow-400" size={28} />
          </div>
          <h2 className="text-lg font-bold text-white uppercase tracking-[0.2em]">Hall of Fame</h2>
        </div>
        <div className="space-y-4">
          {highScores.length > 0 ? (
            highScores.map((hs, index) => (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                key={hs.id} 
                className="flex items-center justify-between bg-white/5 p-4 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <span className="text-white/30 font-bold text-xs w-6">{index + 1}.</span>
                  <span className="text-white text-xs tracking-wider">{hs.userName.toUpperCase()}</span>
                </div>
                <span className="text-yellow-400 font-black text-sm">{hs.score}</span>
              </motion.div>
            ))
          ) : (
            <p className="text-white/20 text-center py-8 text-xs tracking-widest">WAITING FOR LEGENDS...</p>
          )}
        </div>
      </div>
    </div>
  );
}
