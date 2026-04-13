# ⚡ FitAI — Smart Workout Detector
### AI-Powered Biomechanics & Real-Time Form Analysis

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Gemini API](https://img.shields.io/badge/Google_Gemini-AI-8E75E9?style=for-the-badge&logo=google-gemini&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Vision-007FFF?style=for-the-badge&logo=google&logoColor=white)

---

## 💎 The Blueprint
**FitAI** is a production-grade fitness intelligence platform that bridges the gap between raw motion and actionable data. By leveraging high-frequency computer vision and Large Language Models, FitAI transforms any webcam into a professional biomechanics coach.

### 🔴 The Problem
Traditional fitness applications are passive. They provide videos but cannot "see" the user, leading to:
- **Poor Form:** Undetected biomechanical errors increasing injury risk.
- **Inaccurate Tracking:** Manual rep counting is tedious and prone to error.
- **Static Workouts:** Lack of adaptability for custom or non-standard movements.

### 🟢 The Solution
FitAI implements a **Real-Time Feedback Loop**:
1. **Vision:** Tracks 33 skeletal landmarks at 30+ FPS using MediaPipe.
2. **Analysis:** Calculates joint angles (e.g., elbow flexion, knee extension) with mathematical precision.
3. **Intelligence:** Uses **Google Gemini 3 Flash** to interpret custom user movements and map them to known biomechanical patterns.
4. **Feedback:** Instant voice and visual cues for form correction and rep counting.

---

## 🧠 Intelligence & Architecture

### System Flow Architecture
```mermaid
graph TD
    A[User Webcam] -->|Raw Video Stream| B(MediaPipe Pose Engine)
    B -->|33 Skeletal Landmarks| C{Biomechanics Processor}
    C -->|Angle Calculations| D[Rep Counter & Form Analysis]
    
    E[User Input: Custom Workout] -->|Natural Language| F(Gemini 3 Flash)
    F -->|Biomechanical Mapping| C
    
    D -->|Real-time Feedback| G[Visual Overlay]
    D -->|Voice Synthesis| H[Audio Feedback]
    D -->|Session Data| I[Analytics Dashboard]
```

### Intelligence Layer: The Gemini Integration
FitAI doesn't just count reps; it *understands* movement. When a user enters a custom workout name, the **Gemini 3 Flash** model analyzes the intent:
- **Contextual Mapping:** Determines if "Chest Press" maps to push-up logic or overhead press logic.
- **Dynamic Thresholds:** Adjusts joint angle triggers based on AI-interpreted movement patterns.
- **Encouraging Coaching:** Generates personalized, biomechanically-sound descriptions for every session.

---

## 🚀 Core Features

| Feature | Description | Technology |
| :--- | :--- | :--- |
| **Real-Time Tracking** | Sub-millisecond skeletal tracking and rep detection. | MediaPipe Pose |
| **AI Workout Interpreter** | Describe any movement; the AI configures the tracking logic. | Google Gemini 3 Flash |
| **Form Analytics** | Detailed breakdown of rep quality (Perfect, Good, Poor). | Custom Math Utils |
| **Voice Coaching** | Hands-free experience with real-time audio cues. | Web Speech API |
| **Performance Dashboard** | Visualized streaks, daily goals, and historical trends. | Recharts |
| **Neon UI Architecture** | A high-contrast, "Space Grotesk" themed interface. | Tailwind CSS |

---

## 🛠️ Setup & Installation

### Prerequisites
- Node.js (v18+)
- A modern browser with webcam access
- **Google Gemini API Key** (Set as `GEMINI_API_KEY` in your environment)

### Installation Steps
1. **Clone the Repository**
   ```bash
   git clone https://github.com/rahulcvwebsitehosting/fit-ai.git
   cd fit-ai
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   Create a `.env` file in the root directory:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

4. **Launch Development Server**
   ```bash
   npm run dev
   ```
   *The app will be available at `http://localhost:3000`*

---

## 📐 UI Blueprint
The interface is designed with a **"Mission Control"** aesthetic, prioritizing data density and high-contrast visibility for users standing several feet away from their screens.

- **The HUD (Heads-Up Display):** A transparent overlay on the video feed showing real-time rep counts and a "Quality Meter."
- **The Command Center:** A sidebar for workout selection and AI interpretation.
- **The Analytics Grid:** A bento-box style dashboard for tracking long-term progress.

---

## 🤝 Connect
**Rahul Shyam**  
*Lead Developer & Biomechanics Enthusiast*

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/in/rahulshyamcivil)
[![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/rahulcvwebsitehosting)

---
*Built with precision for the next generation of athletes.*
