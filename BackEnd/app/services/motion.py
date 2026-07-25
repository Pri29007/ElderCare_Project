import cv2
import numpy as np
from PIL import Image
import io
import base64

class MotionDetector:
    def __init__(self, threshold: float = 15.0):
        self.threshold = threshold
        self.prev_frame = None
        self.frame_count = 0
        # Background subtractor for better detection
        self.bg_subtractor = cv2.createBackgroundSubtractorMOG2(
            history=100,
            varThreshold=40,
            detectShadows=False
        )

    def should_analyze(self, frame_bytes: bytes) -> tuple[bool, float]:
        """
        Returns (should_analyze, motion_score)
        Only returns True if significant motion detected
        """
        # Decode frame
        nparr = np.frombuffer(frame_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if frame is None:
            return False, 0.0

        # Resize for faster processing
        small = cv2.resize(frame, (320, 240))
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        gray = cv2.GaussianBlur(gray, (21, 21), 0)

        self.frame_count += 1

        # Always analyze first frame
        if self.prev_frame is None:
            self.prev_frame = gray
            return False, 0.0

        # Background subtraction
        fg_mask = self.bg_subtractor.apply(small)
        motion_score = float(fg_mask.mean())

        # Simple frame diff as backup
        diff = cv2.absdiff(self.prev_frame, gray)
        diff_score = float(diff.mean())

        self.prev_frame = gray

        # Use max of both methods
        final_score = max(motion_score, diff_score)
        should_analyze = final_score > self.threshold

        return should_analyze, final_score

    def decode_base64_frame(self, b64_frame: str) -> bytes:
        """Convert base64 frame from WebRTC to bytes"""
        # Remove data URL prefix if present
        if "," in b64_frame:
            b64_frame = b64_frame.split(",")[1]
        return base64.b64decode(b64_frame)


# Singleton per camera session
motion_detectors: dict[str, MotionDetector] = {}

def get_motion_detector(session_id: str) -> MotionDetector:
    if session_id not in motion_detectors:
        motion_detectors[session_id] = MotionDetector()
    return motion_detectors[session_id]