
class AudioManager {
  private audioContext: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentBgm: AudioBufferSourceNode | null = null;
  private isInitialized = false;
  private bgmVolume = 0.5;
  private sfxVolume = 0.7;
  private isMuted = false;

  init() {
    if (this.isInitialized) return;
    this.audioContext = new AudioContext();
    this.bgmGain = this.audioContext.createGain();
    this.sfxGain = this.audioContext.createGain();
    this.bgmGain.connect(this.audioContext.destination);
    this.sfxGain.connect(this.audioContext.destination);
    this.bgmGain.gain.value = this.bgmVolume;
    this.sfxGain.gain.value = this.sfxVolume;
    this.isInitialized = true;
  }

  setBgmVolume(volume: number) {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.isMuted ? 0 : this.bgmVolume;
    }
  }

  setSfxVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.isMuted ? 0 : this.bgmVolume;
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
    }
    return this.isMuted;
  }

  playBgm() {
    if (!this.audioContext || !this.bgmGain) return;
    
    if (this.currentBgm) {
      this.currentBgm.stop();
    }

    const ctx = this.audioContext;
    const source = ctx.createBufferSource();
    const bufferSize = ctx.sampleRate * 30;
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let phase = 0;
      
      for (let i = 0; i < bufferSize; i++) {
        const t = i / ctx.sampleRate;
        
        let sample = 0;
        
        sample += Math.sin(2 * Math.PI * 220 * t + phase) * 0.1;
        sample += Math.sin(2 * Math.PI * 440 * t + phase * 1.5) * 0.05;
        sample += Math.sin(2 * Math.PI * 110 * t + phase * 0.5) * 0.08;
        
        sample += Math.sin(2 * Math.PI * 330 * t * 0.99 + phase) * 0.04;
        sample += Math.sin(2 * Math.PI * 660 * t * 1.01 + phase) * 0.02;
        
        phase += 0.02;
        
        const envelope = Math.sin(Math.PI * t / 30);
        sample *= envelope * 0.3;
        
        data[i] = sample;
      }
    }
    
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.bgmGain);
    source.start();
    this.currentBgm = source;
  }

  stopBgm() {
    if (this.currentBgm) {
      this.currentBgm.stop();
      this.currentBgm = null;
    }
  }

  playCardPlay() {
    this.playTone(523, 0.1, 'square');
  }

  playCardDraw() {
    this.playTone(659, 0.08, 'sine');
  }

  playAttack() {
    this.playTone(294, 0.15, 'sawtooth');
    setTimeout(() => this.playTone(440, 0.1, 'square'), 50);
  }

  playBlock() {
    this.playTone(349, 0.12, 'sine');
    setTimeout(() => this.playTone(523, 0.1, 'sine'), 60);
  }

  playHeal() {
    this.playTone(523, 0.1, 'sine');
    setTimeout(() => this.playTone(659, 0.1, 'sine'), 80);
    setTimeout(() => this.playTone(784, 0.15, 'sine'), 160);
  }

  playDamage() {
    this.playTone(150, 0.2, 'sawtooth');
    setTimeout(() => this.playTone(100, 0.15, 'sawtooth'), 100);
  }

  playVictory() {
    this.playTone(523, 0.2, 'sine');
    setTimeout(() => this.playTone(659, 0.2, 'sine'), 200);
    setTimeout(() => this.playTone(784, 0.3, 'sine'), 400);
  }

  playDefeat() {
    this.playTone(440, 0.3, 'sine');
    setTimeout(() => this.playTone(349, 0.3, 'sine'), 300);
    setTimeout(() => this.playTone(294, 0.4, 'sine'), 600);
  }

  playButtonClick() {
    this.playTone(880, 0.05, 'square');
  }

  playGold() {
    this.playTone(880, 0.1, 'sine');
    setTimeout(() => this.playTone(1100, 0.1, 'sine'), 80);
    setTimeout(() => this.playTone(1320, 0.1, 'sine'), 160);
  }

  playRelic() {
    this.playTone(659, 0.15, 'triangle');
    setTimeout(() => this.playTone(880, 0.15, 'triangle'), 150);
  }

  playPotion() {
    this.playTone(440, 0.1, 'sine');
    setTimeout(() => this.playTone(660, 0.1, 'sine'), 100);
  }

  playStatus() {
    this.playTone(330, 0.1, 'triangle');
  }

  playEnemyDeath() {
    this.playTone(200, 0.3, 'sawtooth');
    setTimeout(() => this.playTone(100, 0.4, 'sawtooth'), 150);
  }

  playEnemyTurn() {
    this.playTone(220, 0.08, 'square');
    setTimeout(() => this.playTone(180, 0.08, 'square'), 80);
  }

  playEnergyUse() {
    this.playTone(784, 0.05, 'sine');
  }

  playScreenTransition() {
    this.playTone(440, 0.08, 'sine');
    setTimeout(() => this.playTone(523, 0.08, 'sine'), 60);
  }

  private playTone(frequency: number, duration: number, type: OscillatorType = 'sine') {
    if (!this.audioContext || !this.sfxGain) return;
    
    const ctx = this.audioContext;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    
    gainNode.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);
  }

  getState() {
    return {
      isInitialized: this.isInitialized,
      isMuted: this.isMuted,
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume
    };
  }
}

export const audioManager = new AudioManager();

