(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    // ─── LOCAL STORAGE KEYS ───
    const STORAGE_KEYS = {
        SHAPES: 'shapelab_shapes',
        SCANNED_IDS: 'shapelab_scanned_ids',
        ACTIVITY_PROGRESS: 'shapelab_activity_progress',
        SETTINGS: 'shapelab_settings'
    };

    // ─── DEFAULT STATE ───
    const defaultSettings = {
        theme: 'glass-light',
        soundMuted: false
    };

    // Load initial state from local storage or defaults
    const savedShapes = JSON.parse(localStorage.getItem(STORAGE_KEYS.SHAPES) || '[]');
    const savedScannedIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.SCANNED_IDS) || '[]');
    const savedProgress = JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTIVITY_PROGRESS) || '{}');
    const savedSettings = { ...defaultSettings, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}') };

    const state = {
        shapes: savedShapes,
        arShapes: [],
        selectedId: null,
        mode: 'together',
        scannedIds: new Set(savedScannedIds),
        currentActivity: null,
        activityProgress: savedProgress,
        settings: savedSettings
    };

    // ─── STATE PERSISTENCE ───
    function saveState() {
        localStorage.setItem(STORAGE_KEYS.SHAPES, JSON.stringify(state.shapes));
        localStorage.setItem(STORAGE_KEYS.SCANNED_IDS, JSON.stringify(Array.from(state.scannedIds)));
        localStorage.setItem(STORAGE_KEYS.ACTIVITY_PROGRESS, JSON.stringify(state.activityProgress));
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    }

    // Expose utility functions on state
    state.save = saveState;

    state.clearAll = function() {
        state.shapes = [];
        state.arShapes = [];
        state.scannedIds.clear();
        state.selectedId = null;
        state.save();
    };

    // ─── WEB AUDIO SOUND SYNTHESIS ───
    let audioCtx = null;

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function playTone(freq, type, duration, gainStart, delay = 0) {
        if (state.settings.soundMuted) return;
        
        // Auto-initialize audio context on first interaction
        initAudio();

        setTimeout(() => {
            try {
                const osc = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                
                osc.connect(gainNode);
                gainNode.connect(audioCtx.destination);
                
                osc.type = type;
                osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
                
                gainNode.gain.setValueAtTime(gainStart, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
                
                osc.start(audioCtx.currentTime);
                osc.stop(audioCtx.currentTime + duration);
            } catch (e) {
                console.warn('Web Audio error:', e);
            }
        }, delay * 1000);
    }

    const sound = {
        tick: () => {
            playTone(800, 'sine', 0.05, 0.05);
        },
        success: () => {
            playTone(523.25, 'sine', 0.15, 0.08); // C5
            playTone(659.25, 'sine', 0.25, 0.08, 0.08); // E5
        },
        complete: () => {
            // C major triad arpeggio
            playTone(523.25, 'sine', 0.15, 0.08, 0.0);   // C5
            playTone(659.25, 'sine', 0.15, 0.08, 0.08);  // E5
            playTone(783.99, 'sine', 0.15, 0.08, 0.16);  // G5
            playTone(1046.50, 'sine', 0.40, 0.10, 0.24); // C6
        },
        error: () => {
            playTone(180, 'triangle', 0.25, 0.15);
        }
    };

    // Expose sound interface
    App.state = state;
    App.sound = sound;
    App.initAudio = initAudio;
})();
