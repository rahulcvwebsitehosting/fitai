
class VoiceService {
  private synth: SpeechSynthesis | null = typeof window !== 'undefined' ? window.speechSynthesis : null;
  private enabled: boolean = true;

  speak(text: string) {
    if (!this.synth || !this.enabled) return;
    
    // Cancel ongoing speech to prioritize new feedback
    this.synth.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.1;
    utterance.pitch = 1.0;
    this.synth.speak(utterance);
  }

  setEnabled(val: boolean) {
    this.enabled = val;
  }
}

export const voiceService = new VoiceService();
