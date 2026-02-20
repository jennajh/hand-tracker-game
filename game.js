console.log("📝 game.js script loaded at", new Date().toISOString());

/**
 * game.js - Hand-Controlled E-Learning Quiz
 */

// --- 1. CONFIGURATION ---
const config = {
  handRadius: 40,
  hoverDuration: 10000, // 10 seconds to "click"
  calibDuration: 3000, // 3 seconds to calibrate
  zones: [
    { id: 0, label: "A", color: "rgba(255, 0, 0, 0.4)", x: 0, y: 0 },
    { id: 1, label: "B", color: "rgba(0, 0, 255, 0.4)", x: 320, y: 0 },
    { id: 2, label: "C", color: "rgba(0, 255, 0, 0.4)", x: 0, y: 240 },
    { id: 3, label: "D", color: "rgba(255, 255, 0, 0.4)", x: 320, y: 240 }
  ]
};

// --- 2. QUESTION BANK ---
const questions = [
  {
    q: "Which Linux distribution is Jenna's favorite?",
    options: ["Arch", "Ubuntu", "Fedora", "Debian"],
    correct: 1
  },
  {
    q: "What does 'UI' stand for in design?",
    options: ["User Internal", "User Interface", "Universal Intel", "Unit Index"],
    correct: 1
  },
  {
    q: "In AI, what does 'ML' usually mean?",
    options: ["Main Logic", "Meta Layer", "Machine Learning", "Manual Load"],
    correct: 2
  }
];

// --- 3. GAME STATE ---
let gameState = {
  hands: [],
  score: 0,
  gameOver: false,
  isCalibrating: true, // Start with calibration
  activeZone: null,     
  hoverStart: null,     
  currentQuestion: 0,
  feedbackType: null,   // "correct" or "wrong"
  animationId: null,
  logicIntervalId: null
};

// --- 4. AUDIO ASSETS ---
const correctSound = new Audio('success.mp3');
const wrongSound = new Audio('error.mp3');

// --- 5. CORE LOGIC FUNCTIONS ---

function checkSelection() {
  if (gameState.hands.length === 0) {
    gameState.activeZone = null;
    gameState.hoverStart = null;
    return;
  }

  const hand = gameState.hands[0]; // Use first detected hand

  if (gameState.isCalibrating) {
    // Calibration Logic: Check if hand is in the center square
    if (hand.x > 220 && hand.x < 420 && hand.y > 140 && hand.y < 340) {
      updateHoverState("center", config.calibDuration, () => {
        gameState.isCalibrating = false;
        gameState.activeZone = null;
        gameState.hoverStart = null;
      });
    } else {
      resetHover();
    }
  } else {
    // Quiz Logic: Check which quadrant
    let zoneId = null;
    if (hand.y < 240) {
      zoneId = hand.x < 320 ? 0 : 1;
    } else {
      zoneId = hand.x < 320 ? 2 : 3;
    }
    
    updateHoverState(zoneId, config.hoverDuration, () => {
      handleAnswer(zoneId);
    });
  }
}

function updateHoverState(zoneId, duration, onComplete) {
  if (gameState.activeZone === zoneId) {
    const elapsed = Date.now() - gameState.hoverStart;
    if (elapsed >= duration) {
      onComplete();
    }
  } else {
    gameState.activeZone = zoneId;
    gameState.hoverStart = Date.now();
  }
}

function resetHover() {
  gameState.activeZone = null;
  gameState.hoverStart = null;
}

function handleAnswer(id) {
  if (gameState.feedbackType) return; // Prevent clicking during feedback flash

  const currentQ = questions[gameState.currentQuestion];

  if (id === currentQ.correct) {
    gameState.score++;
    gameState.feedbackType = "correct";
    correctSound.play().catch(e => console.log("Audio play blocked"));
  } else {
    gameState.feedbackType = "wrong";
    wrongSound.play().catch(e => console.log("Audio play blocked"));
  }

  updateScoreDisplay();

  resetHover();

  setTimeout(() => {
    gameState.feedbackType = null;
    if (gameState.currentQuestion < questions.length - 1) {
      gameState.currentQuestion++;
    } else {
      endGame();
    }
  }, 1000);
}

function updateScoreDisplay() {
  const scoreEl = document.getElementById("score");
  if (scoreEl) {
    scoreEl.textContent = String(gameState.score);
  }
}

// --- 6. RENDERING ---

function render() {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const webcam = document.getElementById("webcam");

  // Draw Mirrored Video
  if (webcam && webcam.readyState === webcam.HAVE_ENOUGH_DATA) {
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(webcam, -canvas.width, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  if (gameState.isCalibrating) {
    drawCalibration(ctx, canvas);
  } else {
    drawQuiz(ctx, canvas);
  }

  drawHands(ctx);
  gameState.animationId = requestAnimationFrame(render);
}

function drawCalibration(ctx, canvas) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  ctx.strokeStyle = "white";
  ctx.lineWidth = 5;
  ctx.strokeRect(220, 140, 200, 200);

  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.fillStyle = "#fff";
  ctx.strokeText("Hold hand here to start quiz", 320, 110);
  ctx.fillText("Hold hand here to start quiz", 320, 110);

  if (gameState.activeZone === "center") {
    const progress = Math.min((Date.now() - gameState.hoverStart) / config.calibDuration, 1);
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(220, 345, 200 * progress, 10);
  }
}

function drawQuiz(ctx, canvas) {
  const currentQ = questions[gameState.currentQuestion];

  // Feedback Flash
  if (gameState.feedbackType === "correct") {
    ctx.fillStyle = "rgba(0, 255, 0, 0.3)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else if (gameState.feedbackType === "wrong") {
    ctx.fillStyle = "rgba(255, 0, 0, 0.3)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Draw Zones
  config.zones.forEach(zone => {
    ctx.fillStyle = zone.color;
    ctx.fillRect(zone.x, zone.y, 320, 240);
    ctx.font = "bold 40px Arial";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#fff";
    ctx.strokeText(zone.label, zone.x + 160, zone.y + 130);
    ctx.fillText(zone.label, zone.x + 160, zone.y + 130);
    
    // Draw Option Text
    ctx.font = "bold 18px Arial";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#fff";
    ctx.strokeText(currentQ.options[zone.id], zone.x + 160, zone.y + 180);
    ctx.fillText(currentQ.options[zone.id], zone.x + 160, zone.y + 180);
  });

  // Draw Progress Bar
  if (gameState.activeZone !== null && !gameState.feedbackType) {
    const active = config.zones[gameState.activeZone];
    if (active) {
        const progress = Math.min((Date.now() - gameState.hoverStart) / config.hoverDuration, 1);
        ctx.fillStyle = "white";
        ctx.fillRect(active.x, active.y + 230, 320 * progress, 10);
    }
  }

  // Question Text
  ctx.font = "bold 24px Arial";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.fillStyle = "#fff";
  ctx.strokeText(currentQ.q, 320, 40);
  ctx.fillText(currentQ.q, 320, 40);
}

function drawHands(ctx) {
  gameState.hands.forEach(hand => {
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, config.handRadius, 0, Math.PI * 2);
    ctx.stroke();
  });
}

// --- 7. INITIALIZATION & GAME LOOP ---

function gameLoop() {
  if (gameState.gameOver) return;
  checkSelection();
  // Render is called via requestAnimationFrame
}

async function startGame() {
  console.log("=== Starting Game ===");
  if (gameState.logicIntervalId) {
    clearInterval(gameState.logicIntervalId);
    gameState.logicIntervalId = null;
  }
  if (gameState.animationId) {
    cancelAnimationFrame(gameState.animationId);
    gameState.animationId = null;
  }
  gameState.gameOver = false;
  gameState.score = 0;
  gameState.currentQuestion = 0;
  gameState.isCalibrating = true;
  gameState.feedbackType = null;
  resetHover();
  updateScoreDisplay();

  const webcam = document.getElementById("webcam");
  const loadingOverlay = document.getElementById("loadingOverlay");
  const loadingStatus = document.getElementById("loadingStatus");
  
  console.log("Showing loading overlay...");
  if (loadingOverlay) {
    loadingOverlay.classList.remove("hidden");
  }
  
  if (!window.handTracking) {
    const errorMsg = "Error: Hand tracking module not found";
    console.error(errorMsg);
    if (loadingStatus) loadingStatus.textContent = errorMsg;
    if (loadingOverlay) loadingOverlay.classList.add("hidden");
    return;
  }

  if (!window.handTrackingInitialized) {
    console.log("Starting hand tracking initialization...");
    
    if (loadingStatus) {
      loadingStatus.innerHTML = "Step 1: Checking libraries...<br><small>Please wait</small>";
    }
    
    const success = await window.handTracking.setupHandTracking(webcam, (hands) => {
      gameState.hands = hands;
    });
    
    if (success) {
      console.log("setupHandTracking successful, starting detection...");
      if (loadingStatus) {
        loadingStatus.innerHTML = "Step 4: Starting detection...<br><small>Almost ready!</small>";
      }
      window.handTracking.startDetection();
      window.handTrackingInitialized = true;
      
      console.log("Waiting 500ms before hiding overlay...");
      await new Promise(resolve => setTimeout(resolve, 500));
      
      console.log("Hiding loading overlay...");
      if (loadingOverlay) {
        loadingOverlay.classList.add("hidden");
      }
    } else {
      const errorMsg = "Failed to initialize hand tracking. Check console for details.";
      console.error(errorMsg);
      if (loadingStatus) {
        loadingStatus.innerHTML = errorMsg + "<br><br><small>Open DevTools (F12) to see error</small>";
      }
      return;
    }
  } else if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }

  console.log("Hiding main overlay and starting render...");
  document.getElementById("overlay").classList.add("hidden");
  render(); // Start rendering
  gameState.logicIntervalId = setInterval(gameLoop, 1000/30); // Run logic at 30fps
  console.log("Game started!");
}

function endGame() {
  gameState.gameOver = true;
  cancelAnimationFrame(gameState.animationId);
  gameState.animationId = null;
  updateScoreDisplay();
  
  const percent = Math.round((gameState.score / questions.length) * 100);
  document.getElementById("overlayMessage").innerHTML = `Quiz Complete!<br>Score: ${percent}%`;
  document.getElementById("startButton").textContent = "Try Again";
  document.getElementById("overlay").classList.remove("hidden");
}

document.getElementById("startButton").addEventListener("click", startGame);

window.addEventListener("DOMContentLoaded", () => {
  const loadingOverlay = document.getElementById("loadingOverlay");
  if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }
});