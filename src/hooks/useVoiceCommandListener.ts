import { useState, useRef, useEffect, useCallback } from 'react';
import { translateSpeechToCli, TranslatedVoiceCommand, TripaneTarget } from '../engine/speechCommandTranslator';

export type VoiceEngineMode = 'web_speech' | 'gemini_audio';

export interface VoiceListenerOptions {
  defaultTargetPane: TripaneTarget;
  onInterimCommand?: (translated: TranslatedVoiceCommand) => void;
  onFinalCommand: (translated: TranslatedVoiceCommand) => void;
  onStatusLog?: (message: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceCommandListener({
  defaultTargetPane,
  onInterimCommand,
  onFinalCommand,
  onStatusLog,
}: VoiceListenerOptions) {
  const webSpeechSupported = typeof window !== 'undefined' && Boolean(getSpeechRecognitionCtor());

  const [engineMode, setEngineMode] = useState<VoiceEngineMode>(webSpeechSupported ? 'web_speech' : 'gemini_audio');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [lastTranslated, setLastTranslated] = useState<TranslatedVoiceCommand | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);

  // Store latest callbacks in refs so long-lived recognition listeners stay fresh
  const onInterimRef = useRef(onInterimCommand);
  const onFinalRef = useRef(onFinalCommand);
  const onStatusRef = useRef(onStatusLog);
  const defaultPaneRef = useRef(defaultTargetPane);

  useEffect(() => {
    onInterimRef.current = onInterimCommand;
  }, [onInterimCommand]);

  useEffect(() => {
    onFinalRef.current = onFinalCommand;
  }, [onFinalCommand]);

  useEffect(() => {
    onStatusRef.current = onStatusLog;
  }, [onStatusLog]);

  useEffect(() => {
    defaultPaneRef.current = defaultTargetPane;
  }, [defaultTargetPane]);

  const stopAudioMeter = useCallback(() => {
    if (levelRafRef.current) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = 0;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setAudioLevel(Math.min(1, avg / 90));
        levelRafRef.current = requestAnimationFrame(update);
      };
      levelRafRef.current = requestAnimationFrame(update);
    } catch {
      // Non-fatal if AudioContext cannot attach
    }
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      // Note: audio meter cleanup runs in recorder.onstop for gemini_audio mode
    } else {
      stopAudioMeter();
      setIsListening(false);
    }
  }, [stopAudioMeter]);

  const startWebSpeech = useCallback(async () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMessage('Web Speech API unavailable in this browser. Switching to Gemini Audio.');
      setEngineMode('gemini_audio');
      return;
    }

    setErrorMessage(null);

    // Optional mic stream for live audio meter and explicit permission check
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        startAudioMeter(stream);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Microphone access denied';
        setErrorMessage(`Microphone permission denied: ${msg}`);
        setIsListening(false);
        return;
      }
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setErrorMessage(null);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interimText = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalText += transcript + ' ';
        } else {
          interimText += transcript;
        }
      }

      if (interimText.trim()) {
        setInterimTranscript(interimText.trim());
        const translatedInterim = translateSpeechToCli(interimText.trim());
        if (!translatedInterim.targetPane) {
          translatedInterim.targetPane = defaultPaneRef.current;
        }
        setLastTranslated(translatedInterim);
        onInterimRef.current?.(translatedInterim);
      }

      if (finalText.trim()) {
        const cleanFinal = finalText.trim();
        setInterimTranscript('');
        const translatedFinal = translateSpeechToCli(cleanFinal);
        if (!translatedFinal.targetPane) {
          translatedFinal.targetPane = defaultPaneRef.current;
        }
        setLastTranslated(translatedFinal);
        onFinalRef.current(translatedFinal);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'no-speech') {
        return; // Keep waiting silently in continuous mode
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage('Microphone permission blocked. Allow mic access in browser settings.');
        shouldKeepListeningRef.current = false;
        stopListening();
        return;
      }
      setErrorMessage(`Speech listener error: ${event.error}`);
    };

    recognition.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          setIsListening(false);
          stopAudioMeter();
        }
      } else {
        setIsListening(false);
        stopAudioMeter();
      }
    };

    recognitionRef.current = recognition;
    shouldKeepListeningRef.current = true;
    try {
      recognition.start();
      onStatusRef.current?.('Microphone listener active (Web Speech). Speak "solve <hash>" or "github <owner/repo>".');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start speech recognition');
      stopListening();
    }
  }, [startAudioMeter, stopAudioMeter, stopListening]);

  const startGeminiAudioCapture = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMessage('Microphone capture is not supported in this browser.');
      return;
    }

    setErrorMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      startAudioMeter(stream);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsListening(false);
        stopAudioMeter();

        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to encode audio chunk'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/speech/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Transcription failed');
          }
          const transcript = (data.transcript || '').trim();
          if (transcript) {
            const translated = translateSpeechToCli(transcript);
            if (!translated.targetPane) {
              translated.targetPane = defaultPaneRef.current;
            }
            setLastTranslated(translated);
            onFinalRef.current(translated);
          } else {
            setErrorMessage('No speech detected in audio clip.');
          }
        } catch (err) {
          setErrorMessage(err instanceof Error ? err.message : 'Gemini audio transcription failed');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      onStatusRef.current?.('Recording audio for Gemini 3.5 Transcribe. Click Stop when finished speaking.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Microphone permission denied');
      stopAudioMeter();
      setIsListening(false);
    }
  }, [startAudioMeter, stopAudioMeter]);

  const startListening = useCallback(() => {
    if (isListening || isTranscribing) return;
    if (engineMode === 'web_speech' && webSpeechSupported) {
      void startWebSpeech();
    } else {
      void startGeminiAudioCapture();
    }
  }, [engineMode, isListening, isTranscribing, startGeminiAudioCapture, startWebSpeech, webSpeechSupported]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopAudioMeter();
    };
  }, [stopAudioMeter]);

  return {
    webSpeechSupported,
    engineMode,
    setEngineMode,
    isListening,
    isTranscribing,
    interimTranscript,
    lastTranslated,
    audioLevel,
    errorMessage,
    clearError: () => setErrorMessage(null),
    startListening,
    stopListening,
    toggleListening,
  };
}
