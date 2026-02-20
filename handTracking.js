console.log("📝 handTracking.js script loaded at", new Date().toISOString());

// Debug: Log what's in window immediately
setTimeout(() => {
  console.log("=== WINDOW CHECK (after 100ms) ===");
  console.log("window.tf:", typeof window.tf, window.tf ? "✓" : "✗");
  console.log("window.handPoseDetection:", typeof window.handPoseDetection, window.handPoseDetection ? "✓" : "✗");
}, 100);

// Hand tracking state
let detector = null;
let video = null;
let isDetecting = false;
let sendHandsCallback = null;

/**
 * Wait for required libraries to load
 */
async function waitForLibraries() {
  const maxWaitTime = 5000; // 5 seconds - should be instant with sync loading
  const startTime = Date.now();
  let checkCount = 0;
  
  console.log("🔄 Verifying libraries...");
  console.log("window.tf:", typeof window.tf);
  console.log("window.handPoseDetection:", typeof window.handPoseDetection);
  
  while (Date.now() - startTime < maxWaitTime) {
    checkCount++;
    
    const tfReady = window.tf !== undefined;
    const handPoseReady = window.handPoseDetection !== undefined;
    
    if (tfReady && handPoseReady) {
      console.log("✅ All libraries ready!");
      return true;
    }
    
    if (checkCount % 3 === 1) {
      console.log(`Still waiting... tf:${tfReady} handPose:${handPoseReady}`);
    }
    
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  console.error("❌ Libraries failed to load");
  return false;
}

/**
 * Setup hand tracking with MediaPipe Hands
 * @param {HTMLVideoElement} videoElement - Video element for webcam
 * @param {Function} sendHands - Called with hand positions [{x, y}]
 */
async function setupHandTracking(videoElement, sendHands) {
  video = videoElement;
  sendHandsCallback = sendHands;

  try {
    console.log("🔍 Step 1: Checking if libraries are loaded...");
    const librariesReady = await waitForLibraries();
    if (!librariesReady) {
      throw new Error("Failed to load required libraries. Check your internet connection and browser console for errors.");
    }

    console.log("✓ Step 1 complete: Libraries are ready\n");

    console.log("🔍 Step 1b: Initializing tfjs backend...");
    try {
      if (window.tf && typeof window.tf.setBackend === "function") {
        await window.tf.setBackend("webgl");
        await window.tf.ready();
        console.log("✓ Step 1b complete: tfjs backend ready\n");
      } else {
        console.warn("tfjs backend init skipped: window.tf not available");
      }
    } catch (backendError) {
      console.warn("tfjs backend init failed, continuing with default:", backendError);
    }
    
    console.log("🔍 Step 2: Requesting webcam access...");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { 
        width: 640, 
        height: 480,
        facingMode: "user" 
      },
    });
    console.log("✓ Step 2 complete: Webcam stream acquired\n");

    console.log("🔍 Step 3: Setting up video element...");
    video.srcObject = stream;
    
    // Wait for video to actually start playing
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Video metadata failed to load"));
      }, 5000);
      
      video.onloadedmetadata = () => {
        clearTimeout(timeout);
        video.width = 640;
        video.height = 480;
        video.play();
        console.log("✓ Step 3 complete: Video element ready\n");
        resolve();
      };
    });

    console.log("🔍 Step 4: Creating hand detector (tfjs runtime)...");
    console.log("   ⏳ Loading model (may take 10-30 seconds)");
    
    const model = window.handPoseDetection.SupportedModels.MediaPipeHands;
    const detectorConfig = {
      runtime: "tfjs",
      maxHands: 2,
      modelType: "full",
    };

    console.log("   Config:", JSON.stringify(detectorConfig, null, 2));
    
    try {
      const startTime = Date.now();
      console.log("   → Calling window.handPoseDetection.createDetector()...");
      
      detector = await window.handPoseDetection.createDetector(model, detectorConfig);
      
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      console.log(`✓ Step 4 complete: Detector created successfully (took ${elapsed}s)\n`);
    } catch (detectorError) {
      console.error("   ❌ Error creating detector:", detectorError.message);
      console.error("   Full error:", detectorError);
      throw detectorError;
    }

    console.log("🔍 Step 5: Warming up the model with initial inference...");
    // Warm up the model with one estimation to ensure it's ready
    const estimationConfig = { flipHorizontal: true };
    await detector.estimateHands(video, estimationConfig);
    console.log("✓ Step 5 complete: Model warmed up\n");

    console.log("🎉 Hand tracking initialized successfully!");
    return true;
  } catch (error) {
    console.error("❌ Critical Error in setupHandTracking:", error);
    console.error("Error details:", error.message);
    return false;
  }
}

/**
 * Start hand detection loop
 */
function startDetection() {
  if (!detector || !video) {
    console.error("Cannot start: Detector or Video missing.");
    return;
  }

  isDetecting = true;
  detectHands();
}

/**
 * Stop hand detection loop
 */
function stopDetection() {
  isDetecting = false;
}

/**
 * Detect hands and call sendHandsCallback with positions
 */
async function detectHands() {
  if (!isDetecting) return;

  try {
    const hands = await detector.estimateHands(video, { flipHorizontal: true });

    // Transform hand landmarks to canvas coordinates
    const handPositions = hands.map((hand) => {
      // Use palm base points for a stable center point
      const palmBase = [0, 5, 9, 13, 17].map((i) => hand.keypoints[i]); 
      const avgX = palmBase.reduce((sum, kp) => sum + kp.x, 0) / palmBase.length;
      const avgY = palmBase.reduce((sum, kp) => sum + kp.y, 0) / palmBase.length;
      const width = video?.videoWidth || 640;

      return {
        x: avgX,
        y: avgY,
      };
    });

    if (sendHandsCallback) {
      sendHandsCallback(handPositions);
    }
  } catch (error) {
    console.error("Detection error:", error);
  }

  // Use requestAnimationFrame for smoother performance than setTimeout
  if (isDetecting) {
    requestAnimationFrame(detectHands);
  }
}

window.handTracking = {
  setupHandTracking,
  startDetection,
  stopDetection,
};