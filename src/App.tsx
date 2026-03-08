import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Volume2, Languages, ArrowRightLeft, Copy, Check, Trash2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SUPPORTED_LANGUAGES } from './constants';
import { translateText, generateSpeech, transcribeAudio } from './services/gemini';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState('es');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleTranslate = async (text: string = inputText) => {
    if (!text.trim()) return;
    setIsTranslating(true);
    try {
      const result = await translateText(text, sourceLang, targetLang);
      setTranslatedText(result);
    } catch (error) {
      console.error('Translation error:', error);
    } finally {
      setIsTranslating(false);
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (inputText.trim()) {
        handleTranslate();
      } else {
        setTranslatedText('');
      }
    }, 800);
    return () => clearTimeout(timeoutId);
  }, [inputText, sourceLang, targetLang]);

  const handleSwapLanguages = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setInputText(translatedText);
    setTranslatedText(inputText);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          setIsTranslating(true);
          try {
            const transcription = await transcribeAudio(base64Audio, sourceLang);
            setInputText(transcription);
            handleTranslate(transcription);
          } catch (error) {
            console.error('Transcription error:', error);
          } finally {
            setIsTranslating(false);
          }
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleSpeak = async () => {
    if (!translatedText || isSpeaking) return;
    setIsSpeaking(true);
    try {
      const audioUrl = await generateSpeech(translatedText);
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.onended = () => setIsSpeaking(false);
        await audio.play();
      } else {
        setIsSpeaking(false);
      }
    } catch (error) {
      console.error('TTS error:', error);
      setIsSpeaking(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center p-4 md:p-8">
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-4xl flex items-center justify-between mb-8"
      >
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
            <Languages className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Translate Lite</h1>
        </div>
        <div className="text-xs font-mono text-zinc-400 uppercase tracking-widest">
          Powered by Gemini
        </div>
      </motion.header>

      <main className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-start">
        {/* Input Panel */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="glass-panel rounded-2xl p-6 flex flex-col gap-4 min-h-[300px]"
        >
          <div className="flex items-center justify-between">
            <select 
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              className="bg-transparent font-medium text-sm focus:outline-none cursor-pointer hover:text-blue-600 transition-colors"
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>{lang.name}</option>
              ))}
            </select>
            <button 
              onClick={() => setInputText('')}
              className="p-2 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-400 hover:text-red-500"
              title="Clear text"
            >
              <Trash2 size={18} />
            </button>
          </div>
          
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type or speak to translate..."
            className="flex-1 bg-transparent resize-none focus:outline-none text-lg leading-relaxed placeholder:text-zinc-300"
          />

          <div className="flex items-center gap-2 mt-auto pt-4 border-t border-zinc-100">
            <button
              onMouseDown={startRecording}
              onMouseUp={stopRecording}
              onMouseLeave={stopRecording}
              onTouchStart={startRecording}
              onTouchEnd={stopRecording}
              className={`p-4 rounded-full transition-all ${
                isRecording 
                  ? 'bg-red-500 text-white scale-110 shadow-lg shadow-red-200 animate-pulse' 
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
              title="Hold to speak"
            >
              {isRecording ? <MicOff size={24} /> : <Mic size={24} />}
            </button>
            <div className="text-xs text-zinc-400 font-medium">
              {isRecording ? 'Listening...' : 'Hold to speak'}
            </div>
          </div>
        </motion.div>

        {/* Swap Button */}
        <div className="flex md:flex-col items-center justify-center py-2 md:py-0">
          <button 
            onClick={handleSwapLanguages}
            className="p-3 bg-white border border-zinc-200 rounded-full shadow-sm hover:shadow-md hover:scale-110 transition-all text-zinc-400 hover:text-blue-600"
          >
            <ArrowRightLeft size={20} className="md:rotate-90" />
          </button>
        </div>

        {/* Output Panel */}
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="glass-panel rounded-2xl p-6 flex flex-col gap-4 min-h-[300px] bg-blue-50/30 border-blue-100"
        >
          <div className="flex items-center justify-between">
            <select 
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-transparent font-medium text-sm focus:outline-none cursor-pointer hover:text-blue-600 transition-colors"
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>{lang.name}</option>
              ))}
            </select>
            <div className="flex gap-1">
              <button 
                onClick={handleCopy}
                className="p-2 hover:bg-blue-100/50 rounded-lg transition-colors text-zinc-400 hover:text-blue-600"
                title="Copy translation"
              >
                {copied ? <Check size={18} className="text-green-600" /> : <Copy size={18} />}
              </button>
            </div>
          </div>

          <div className="flex-1 text-lg leading-relaxed relative">
            {isTranslating ? (
              <div className="flex items-center gap-2 text-blue-600 font-medium animate-pulse">
                <Loader2 className="animate-spin" size={20} />
                <span>Translating...</span>
              </div>
            ) : (
              <p className={translatedText ? 'text-zinc-900' : 'text-zinc-300'}>
                {translatedText || 'Translation will appear here...'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 mt-auto pt-4 border-t border-blue-100">
            <button
              onClick={handleSpeak}
              disabled={!translatedText || isSpeaking}
              className={`p-4 rounded-full transition-all ${
                isSpeaking 
                  ? 'bg-blue-600 text-white scale-110 shadow-lg shadow-blue-200' 
                  : 'bg-blue-100 text-blue-600 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed'
              }`}
              title="Listen to translation"
            >
              <Volume2 size={24} className={isSpeaking ? 'animate-bounce' : ''} />
            </button>
            <div className="text-xs text-blue-600 font-medium">
              {isSpeaking ? 'Speaking...' : 'Listen'}
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="mt-12 text-zinc-400 text-sm max-w-lg text-center leading-relaxed">
        <p>
          A minimal translation tool built for speed. 
          Supports text input and voice transcription.
        </p>
      </footer>
    </div>
  );
}
