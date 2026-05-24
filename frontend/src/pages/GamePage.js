import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { gameAPI, vehicleAPI } from '../services/api';

const CANVAS_WIDTH = 1180;
const CANVAS_HEIGHT = 680;
const ROAD_WIDTH = 640;
const ROAD_LEFT = (CANVAS_WIDTH - ROAD_WIDTH) / 2;
const ROAD_RIGHT = ROAD_LEFT + ROAD_WIDTH;
const LANE_COUNT = 6;
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;
const PLAYER_Y = CANVAS_HEIGHT - 132;
const UI_REFRESH_MS = 100;
const ZEBRA_STRIPE_COUNT = 8;
const ZEBRA_STRIPE_PITCH = 12;
const ZEBRA_STRIPE_HEIGHT = 8;
const ZEBRA_START_OFFSET = 140;
const ZEBRA_AREA_HEIGHT = (ZEBRA_STRIPE_COUNT - 1) * ZEBRA_STRIPE_PITCH + ZEBRA_STRIPE_HEIGHT;
const ZEBRA_STOP_ZONE_OFFSET_TOP = 18;
const ZEBRA_STOP_ZONE_OFFSET_BOTTOM = 108;
const ZEBRA_REQUIRED_STOP_SECONDS = 1.5;
const ZEBRA_PASS_MARGIN = 24;
const PARALLEL_EVENT_UNLOCK_DISTANCE = 500;
const TRAFFIC_SPEED_BOOST_DISTANCE = 1500;
const TRAFFIC_SPEED_BOOST_FACTOR = 1.2;

const EVENT_AUDIO_CUES = {
    TRAFFIC_LIGHT: [440, 554],
    AMBULANCE_APPROACH: [740, 932],
    OVERSPEED_ZONE: [520, 655],
    ROADBLOCK: [392, 311],
    UTURN_RESTRICTION: [587, 494],
    ZEBRA_CROSSING: [523, 659],
};

const rewardFromFine = (fineAmount) => Math.round(fineAmount * 0.7);

const DEFAULT_PAIR_KEY_BY_TYPE = {
    TRAFFIC_LIGHT: 'trafficlight',
    AMBULANCE_APPROACH: 'ambulance',
    OVERSPEED_ZONE: 'school',
    ROADBLOCK: 'roadblock',
    UTURN_RESTRICTION: 'uturn',
    ZEBRA_CROSSING: 'zebracrossing',
};

const PARALLEL_EVENT_SPEC = {
    roadblock: { type: 'ROADBLOCK' },
    uturn: { type: 'UTURN_RESTRICTION' },
    trafficlight: { type: 'TRAFFIC_LIGHT' },
    ambulance: { type: 'AMBULANCE_APPROACH' },
    zebracrossing: { type: 'ZEBRA_CROSSING' },
    school: { type: 'OVERSPEED_ZONE', zoneTheme: 'school' },
    hospital: { type: 'OVERSPEED_ZONE', zoneTheme: 'hospital' },
};

const PARALLEL_EVENT_PAIRS = [
    ['roadblock', 'school'],
    ['roadblock', 'hospital'],
    ['roadblock', 'trafficlight'],
    ['roadblock', 'uturn'],
    ['roadblock', 'ambulance'],
    ['roadblock', 'zebracrossing'],
    ['uturn', 'school'],
    ['uturn', 'hospital'],
    ['uturn', 'trafficlight'],
    ['uturn', 'zebracrossing'],
    ['trafficlight', 'school'],
    ['trafficlight', 'hospital'],
    ['zebracrossing', 'school'],
    ['zebracrossing', 'hospital'],
];

const VEHICLE_PROFILES = {
    basic_sedan: {
        label: 'Basic Sedan',
        color: '#2ec4ff',
        accent: '#e9f9ff',
        maxSpeed: 185,
        acceleration: 20,
        braking: 130,
        handling: 9,
    },
    sports_car: {
        label: 'Sports Car',
        color: '#ff6b57',
        accent: '#ffe6de',
        maxSpeed: 400,
        acceleration: 30,
        braking: 160,
        handling: 10,
    },
    suv: {
        label: 'SUV',
        color: '#7adf6d',
        accent: '#efffe8',
        maxSpeed: 170,
        acceleration: 20,
        braking: 150,
        handling: 7.5,
    },
    electric_car: {
        label: 'Electric Car',
        color: '#ae7dff',
        accent: '#f1eaff',
        maxSpeed: 210,
        acceleration: 58,
        braking: 180,
        handling: 9.5,
    },
};

const TRAFFIC_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#7bdff2', '#f78c6b'];
const TRAFFIC_VARIANTS = [
    { kind: 'sedan', width: 38, height: 72, bodyColor: '#ffd166', accentColor: '#fff1bf' },
    { kind: 'suv', width: 40, height: 78, bodyColor: '#7bdff2', accentColor: '#dffbff' },
    { kind: 'bus', width: 48, height: 110, bodyColor: '#f78c6b', accentColor: '#fff0e6' },
    { kind: 'motorcycle', width: 22, height: 56, bodyColor: '#ef476f', accentColor: '#ffe0ea' },
    { kind: 'bicycle', width: 18, height: 48, bodyColor: '#a8ff60', accentColor: '#efffe2' },
];

const EVENT_LIBRARY = {
    TRAFFIC_LIGHT: {
        label: 'Traffic Light',
        hint: 'Come to a full stop at the red signal and wait for green.',
        violationType: 'SIGNAL_VIOLATION',
        fineAmount: 300,
        rewardPoints: rewardFromFine(300),
        penaltyPoints: -50,
    },
    AMBULANCE_APPROACH: {
        label: 'Ambulance Approach',
        hint: 'You have 3 seconds to clear the lane before the ambulance reaches you.',
        violationType: 'RASH_DRIVING',
        fineAmount: 500,
        rewardPoints: rewardFromFine(500),
        penaltyPoints: -80,
    },
    OVERSPEED_ZONE: {
        label: 'Overspeed Zone',
        hint: 'Slow down through the hospital or school zone before the cameras flag you.',
        violationType: 'OVERSPEED',
        fineAmount: 400,
        rewardPoints: rewardFromFine(400),
        penaltyPoints: -70,
    },
    ROADBLOCK: {
        label: 'Roadblock',
        hint: 'Change lanes before the barricade closes your path.',
        violationType: 'WRONG_LANE',
        fineAmount: 200,
        rewardPoints: rewardFromFine(200),
        penaltyPoints: -75,
    },
    UTURN_RESTRICTION: {
        label: 'No U-Turn',
        hint: 'Stay off the turn pocket and keep moving straight.',
        violationType: 'NO_STOP',
        fineAmount: 100,
        rewardPoints: rewardFromFine(100),
        penaltyPoints: -65,
    },
    ZEBRA_CROSSING: {
        label: 'Zebra Crossing',
        hint: 'Stop before the zebra area for 1.5 seconds, then continue when safe.',
        violationType: 'RASH_DRIVING',
        fineAmount: 400,
        rewardPoints: rewardFromFine(400),
        penaltyPoints: -80,
    },
};

const FEATURE_SEQUENCE = [
    'TRAFFIC_LIGHT',
    'AMBULANCE_APPROACH',
    'OVERSPEED_ZONE',
    'ROADBLOCK',
    'UTURN_RESTRICTION',
    'ZEBRA_CROSSING',
];

const initialHud = {
    speed: 0,
    distance: 0,
    dodges: 0,
    topSpeed: 0,
    lane: 2,
    elapsed: 0,
    score: 0,
    currentObjective: 'Press W or Up to roll forward.',
    currentHint: 'The road stays still until you accelerate.',
};

const createLogEntry = (message, tone = 'info') => ({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    message,
    tone,
});

const getLaneX = (laneIndex, width) =>
    ROAD_LEFT + laneIndex * LANE_WIDTH + (LANE_WIDTH - width) / 2;

const getVehicleProfile = (vehicleType) =>
    VEHICLE_PROFILES[vehicleType] || VEHICLE_PROFILES.basic_sedan;

const shuffle = (items) => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }
    return copy;
};

const getZebraCrossingBounds = (event) => {
    const top = event.y + ZEBRA_START_OFFSET;
    const bottom = top + ZEBRA_AREA_HEIGHT;
    return {
        top,
        bottom,
        // Stop zone is intentionally on the near side of the crossing (between car and zebra area).
        stopZoneTop: bottom + ZEBRA_STOP_ZONE_OFFSET_TOP,
        stopZoneBottom: bottom + ZEBRA_STOP_ZONE_OFFSET_BOTTOM,
    };
};

const getPairKeyForEvent = (event) => {
    if (!event) {
        return null;
    }

    if (event.pairKey) {
        return event.pairKey;
    }

    if (event.type === 'OVERSPEED_ZONE') {
        return event.zoneTheme === 'hospital' ? 'hospital' : 'school';
    }

    return DEFAULT_PAIR_KEY_BY_TYPE[event.type] || null;
};

const getPairOptions = (pairKey) => {
    const spec = PARALLEL_EVENT_SPEC[pairKey];
    if (!spec) {
        return null;
    }

    return {
        type: spec.type,
        pairKey,
        zoneTheme: spec.zoneTheme,
    };
};

const getPairsContaining = (pairKey) =>
    PARALLEL_EVENT_PAIRS.filter(([left, right]) => left === pairKey || right === pairKey);

const createWorld = (profile) => {
    const player = {
        width: 42,
        height: 82,
        laneIndex: 1,
        x: getLaneX(1, 42),
        targetX: getLaneX(1, 42),
        y: PLAYER_Y,
        speed: 0,
        maxSpeed: profile.maxSpeed,
        acceleration: profile.acceleration,
        braking: profile.braking,
        handling: profile.handling,
    };

    return {
        running: true,
        crashed: false,
        player,
        profile,
        trafficCars: [],
        activeEvents: [],
        featureQueue: shuffle(FEATURE_SEQUENCE),
        trafficCooldown: 0.9,
        featureCooldown: 2.8,
        laneDashOffset: 0,
        distance: 0,
        elapsed: 0,
        dodges: 0,
        score: 0,
        topSpeed: 0,
        coinsEarned: 0,
        highTrafficAlert: null,
        violationInSession: false,
        consecutiveSuccess: 0,
    };
};

const createTrafficCar = (playerSpeed) => {
    const variant = TRAFFIC_VARIANTS[Math.floor(Math.random() * TRAFFIC_VARIANTS.length)];
    const laneIndex = Math.floor(Math.random() * LANE_COUNT);
    const direction = Math.random() < 0.68 ? 'same' : 'opposite';
    const cruiseSpeed =
        direction === 'same'
            ? Math.max(18, playerSpeed - 30 + Math.random() * 42)
            : 85 + Math.random() * 70;

    return {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        laneIndex,
        x: getLaneX(laneIndex, variant.width),
        y:
            direction === 'same'
                ? -variant.height - 60 - Math.random() * 320
                : -variant.height - 30,
        width: variant.width,
        height: variant.height,
        kind: variant.kind,
        direction,
        cruiseSpeed,
        color:
            variant.kind === 'sedan' || variant.kind === 'suv'
                ? TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]
                : variant.bodyColor,
        accent: variant.accentColor,
        passed: false,
    };
};

const createFeatureEvent = (type, playerLane, options = {}) => {
    const pairKey = options.pairKey || DEFAULT_PAIR_KEY_BY_TYPE[type] || null;

    switch (type) {
        case 'TRAFFIC_LIGHT':
            return {
                id: `${type}-${Date.now()}`,
                type,
                y: -280,
                lightState: 'red',
                stoppedTime: 0,
                greenLogged: false,
                reported: false,
                pairKey,
            };
        case 'AMBULANCE_APPROACH':
            return {
                id: `${type}-${Date.now()}`,
                type,
                laneIndex: playerLane,
                ambulanceY: CANVAS_HEIGHT + 140,
                warningTimer: 0,
                graceDuration: 5,
                cleared: false,
                instruction: 'Ambulance detected behind you. Change lane within 5.0 seconds.',
                reported: false,
                pairKey,
            };
        case 'OVERSPEED_ZONE':
            {
                const zoneTheme = options.zoneTheme || (Math.random() > 0.5 ? 'school' : 'hospital');
                const speedLimit = zoneTheme === 'school' ? 40 : 30;
                return {
                    id: `${type}-${Date.now()}`,
                    type,
                    y: -360,
                    zoneTheme,
                    speedLimit,
                    objectiveLabel: zoneTheme === 'school' ? 'School Zone' : 'Hospital Zone',
                    instruction:
                        zoneTheme === 'school'
                            ? `School zone ahead. Keep it under ${speedLimit} km/h near students.`
                            : `Hospital zone ahead. Keep it under ${speedLimit} km/h for emergency access.`,
                    overspeedDetected: false,
                    reported: false,
                    pairKey: options.pairKey || zoneTheme,
                };
            }
        case 'ROADBLOCK':
            return {
                id: `${type}-${Date.now()}`,
                type,
                y: -260,
                laneIndex: Math.floor(Math.random() * LANE_COUNT),
                reported: false,
                pairKey,
            };
        case 'UTURN_RESTRICTION':
            return {
                id: `${type}-${Date.now()}`,
                type,
                y: -240,
                reported: false,
                pairKey,
            };
        case 'ZEBRA_CROSSING':
            return {
                id: `${type}-${Date.now()}`,
                type,
                y: -240,
                stoppedTime: 0,
                released: false,
                instruction: 'Stop before the zebra area for 1.5 seconds, then continue.',
                reported: false,
                pairKey,
            };
        default:
            return null;
    }
};

const getAdjacentLaneOrder = (laneIndex) => {
    const lanes = [];
    if (laneIndex > 0) lanes.push(laneIndex - 1);
    if (laneIndex < LANE_COUNT - 1) lanes.push(laneIndex + 1);
    return lanes;
};

function GamePage({ user, onUpdateUser }) {
    const navigate = useNavigate();
    const canvasRef = useRef(null);
    const animationRef = useRef(null);
    const lastFrameRef = useRef(0);
    const uiRefreshRef = useRef(0);
    const worldRef = useRef(null);
    const backendSessionIdRef = useRef(null);
    const keysRef = useRef({
        accelerate: false,
        brake: false,
        left: false,
        right: false,
    });
    const laneLockRef = useRef({ left: false, right: false });
    const userRef = useRef(user);
    const onUpdateUserRef = useRef(onUpdateUser);
    const startRequestRef = useRef(0);
    const isStartingSessionRef = useRef(false);
    const audioContextRef = useRef(null);
    const audioNodesRef = useRef(null);
    const musicIntervalRef = useRef(null);
    const ambulanceSirenIntervalRef = useRef(null);
    const musicStepRef = useRef(0);
    const audioActivatedRef = useRef(false);

    const [gameStatus, setGameStatus] = useState('loading');
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [hud, setHud] = useState(initialHud);
    const [statusMessage, setStatusMessage] = useState('Loading simulation...');
    const [activityLog, setActivityLog] = useState([createLogEntry('Simulation booting.')]);
    const [sessionStats, setSessionStats] = useState({
        challansIssued: 0,
        pendingFineTotal: 0,
        backendSessionId: null,
        coinsEarned: 0,
        currentBalance: user?.balance || 0,
        recoveryMode: false,
        recoveryPendingAmount: 0,
    });

    useEffect(() => {
        userRef.current = user;
    }, [user]);

    useEffect(() => {
        onUpdateUserRef.current = onUpdateUser;
    }, [onUpdateUser]);

    useEffect(
        () => () => {
            if (musicIntervalRef.current) {
                window.clearInterval(musicIntervalRef.current);
                musicIntervalRef.current = null;
            }
            if (ambulanceSirenIntervalRef.current) {
                window.clearInterval(ambulanceSirenIntervalRef.current);
                ambulanceSirenIntervalRef.current = null;
            }

            const nodes = audioNodesRef.current;
            if (nodes?.engineOscA) {
                try {
                    nodes.engineOscA.stop();
                } catch (error) {
                    // Oscillator can already be stopped during strict-mode cleanup.
                }
            }
            if (nodes?.engineOscB) {
                try {
                    nodes.engineOscB.stop();
                } catch (error) {
                    // Oscillator can already be stopped during strict-mode cleanup.
                }
            }
            if (nodes?.sirenOscA) {
                try {
                    nodes.sirenOscA.stop();
                } catch (error) {
                    // Oscillator can already be stopped during strict-mode cleanup.
                }
            }
            if (nodes?.sirenOscB) {
                try {
                    nodes.sirenOscB.stop();
                } catch (error) {
                    // Oscillator can already be stopped during strict-mode cleanup.
                }
            }

            const ctx = audioContextRef.current;
            if (ctx) {
                ctx.close().catch(() => undefined);
            }
            audioContextRef.current = null;
            audioNodesRef.current = null;
        },
        []
    );

    const selectedProfile = useMemo(
        () => getVehicleProfile(selectedVehicle?.vehicle_type),
        [selectedVehicle]
    );

    const startBackgroundMusic = useCallback(() => {
        if (musicIntervalRef.current) {
            return;
        }

        const progression = [220, 261.63, 293.66, 329.63, 293.66, 261.63];
        musicIntervalRef.current = window.setInterval(() => {
            const ctx = audioContextRef.current;
            const nodes = audioNodesRef.current;
            if (!ctx || !nodes?.musicGain) {
                return;
            }

            const base = progression[musicStepRef.current % progression.length];
            musicStepRef.current += 1;

            const envelope = ctx.createGain();
            envelope.gain.setValueAtTime(0.0001, ctx.currentTime);
            envelope.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.06);
            envelope.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.52);
            envelope.connect(nodes.musicGain);

            const noteA = ctx.createOscillator();
            noteA.type = 'triangle';
            noteA.frequency.setValueAtTime(base, ctx.currentTime);
            noteA.connect(envelope);

            const noteB = ctx.createOscillator();
            noteB.type = 'sine';
            noteB.frequency.setValueAtTime(base * 1.5, ctx.currentTime);
            noteB.connect(envelope);

            noteA.start();
            noteB.start();
            noteA.stop(ctx.currentTime + 0.55);
            noteB.stop(ctx.currentTime + 0.55);
        }, 620);
    }, []);

    const ensureAudioReady = useCallback(() => {
        if (typeof window === 'undefined') {
            return null;
        }
        if (!audioActivatedRef.current) {
            return null;
        }

        if (!audioContextRef.current) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) {
                return null;
            }

            const ctx = new AudioContextClass();
            const masterGain = ctx.createGain();
            masterGain.gain.value = 0.55;
            masterGain.connect(ctx.destination);

            const musicGain = ctx.createGain();
            musicGain.gain.value = 1;
            musicGain.connect(masterGain);

            const engineFilter = ctx.createBiquadFilter();
            engineFilter.type = 'lowpass';
            engineFilter.frequency.value = 720;
            engineFilter.Q.value = 0.7;

            const engineGain = ctx.createGain();
            engineGain.gain.value = 0.0001;
            engineGain.connect(engineFilter);
            engineFilter.connect(masterGain);

            const engineOscA = ctx.createOscillator();
            engineOscA.type = 'sawtooth';
            engineOscA.frequency.value = 66;
            engineOscA.connect(engineGain);
            engineOscA.start();

            const engineOscB = ctx.createOscillator();
            engineOscB.type = 'triangle';
            engineOscB.frequency.value = 98;
            engineOscB.connect(engineGain);
            engineOscB.start();

            audioContextRef.current = ctx;
            audioNodesRef.current = {
                masterGain,
                musicGain,
                engineGain,
                engineFilter,
                engineOscA,
                engineOscB,
            };
        }

        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => undefined);
        }

        startBackgroundMusic();
        return ctx;
    }, [startBackgroundMusic]);

    const activateAudio = useCallback(() => {
        if (audioActivatedRef.current) {
            ensureAudioReady();
            return;
        }

        audioActivatedRef.current = true;
        ensureAudioReady();
    }, [ensureAudioReady]);

    const setAmbulanceSirenEnabled = useCallback(
        (enabled) => {
            const ctx = ensureAudioReady();
            const nodes = audioNodesRef.current;
            if (!ctx || !nodes?.masterGain) {
                return;
            }

            if (enabled) {
                if (nodes.sirenOscA && nodes.sirenOscB) {
                    return;
                }

                const sirenGain = ctx.createGain();
                sirenGain.gain.setValueAtTime(0.0001, ctx.currentTime);
                sirenGain.connect(nodes.masterGain);

                const sirenOscA = ctx.createOscillator();
                sirenOscA.type = 'sawtooth';
                sirenOscA.frequency.setValueAtTime(780, ctx.currentTime);
                sirenOscA.connect(sirenGain);
                sirenOscA.start();

                const sirenOscB = ctx.createOscillator();
                sirenOscB.type = 'triangle';
                sirenOscB.frequency.setValueAtTime(390, ctx.currentTime);
                sirenOscB.connect(sirenGain);
                sirenOscB.start();

                nodes.sirenGain = sirenGain;
                nodes.sirenOscA = sirenOscA;
                nodes.sirenOscB = sirenOscB;

                let highSweep = true;
                const sweep = () => {
                    const now = ctx.currentTime;
                    const mainTarget = highSweep ? 980 : 660;
                    const subTarget = highSweep ? 495 : 330;

                    sirenOscA.frequency.cancelScheduledValues(now);
                    sirenOscA.frequency.setTargetAtTime(mainTarget, now, 0.09);
                    sirenOscB.frequency.cancelScheduledValues(now);
                    sirenOscB.frequency.setTargetAtTime(subTarget, now, 0.1);
                    sirenGain.gain.cancelScheduledValues(now);
                    sirenGain.gain.setTargetAtTime(0.16, now, 0.05);

                    highSweep = !highSweep;
                };

                sweep();
                if (ambulanceSirenIntervalRef.current) {
                    window.clearInterval(ambulanceSirenIntervalRef.current);
                }
                ambulanceSirenIntervalRef.current = window.setInterval(sweep, 430);
                return;
            }

            if (ambulanceSirenIntervalRef.current) {
                window.clearInterval(ambulanceSirenIntervalRef.current);
                ambulanceSirenIntervalRef.current = null;
            }

            if (nodes.sirenGain) {
                nodes.sirenGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
            }
            if (nodes.sirenOscA) {
                try {
                    nodes.sirenOscA.stop(ctx.currentTime + 0.24);
                } catch (error) {
                    // Oscillator can already be stopped if cleanup happened first.
                }
            }
            if (nodes.sirenOscB) {
                try {
                    nodes.sirenOscB.stop(ctx.currentTime + 0.24);
                } catch (error) {
                    // Oscillator can already be stopped if cleanup happened first.
                }
            }
            delete nodes.sirenGain;
            delete nodes.sirenOscA;
            delete nodes.sirenOscB;
        },
        [ensureAudioReady]
    );

    const playEventSound = useCallback(
        (eventType, outcome = 'incoming') => {
            const frequencies = EVENT_AUDIO_CUES[eventType] || [440, 554];
            const ctx = ensureAudioReady();
            const nodes = audioNodesRef.current;
            if (!ctx || !nodes?.masterGain) {
                return;
            }

            const pattern =
                outcome === 'success'
                    ? [frequencies[0], frequencies[1], frequencies[1] * 1.15]
                    : outcome === 'violation'
                        ? [frequencies[1], frequencies[0] * 0.9, frequencies[0] * 0.7]
                        : [frequencies[0], frequencies[1]];

            pattern.forEach((freq, index) => {
                const offset = index * 0.09;
                const osc = ctx.createOscillator();
                osc.type = outcome === 'violation' ? 'square' : 'sine';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);
                const cueGain = outcome === 'violation' ? 0.13 : 0.11;

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
                gain.gain.linearRampToValueAtTime(cueGain, ctx.currentTime + offset + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.17);

                osc.connect(gain);
                gain.connect(nodes.masterGain);
                osc.start(ctx.currentTime + offset);
                osc.stop(ctx.currentTime + offset + 0.18);
            });
        },
        [ensureAudioReady]
    );

    const updateEngineSound = useCallback(
        (speed, maxSpeed) => {
            const ctx = ensureAudioReady();
            const nodes = audioNodesRef.current;
            if (!ctx || !nodes?.engineGain) {
                return;
            }

            const normalized = maxSpeed > 0 ? Math.min(speed / maxSpeed, 1) : 0;
            const active = speed > 1;
            const targetGain = active ? 0.03 + normalized * 0.16 : 0.0001;
            const baseFrequency = 62 + normalized * 158;

            nodes.engineOscA.frequency.setTargetAtTime(baseFrequency, ctx.currentTime, 0.06);
            nodes.engineOscB.frequency.setTargetAtTime(baseFrequency * 1.45, ctx.currentTime, 0.06);
            nodes.engineFilter.frequency.setTargetAtTime(540 + normalized * 1320, ctx.currentTime, 0.08);
            nodes.engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.1);
        },
        [ensureAudioReady]
    );

    const pushLog = useCallback((message, tone = 'info') => {
        setActivityLog((prev) => [
            createLogEntry(message, tone),
            ...prev.slice(0, 9),
        ]);
    }, []);

    const stopLoop = useCallback(() => {
        if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }
    }, []);

    const syncHud = useCallback(() => {
        const world = worldRef.current;
        if (!world) {
            return;
        }

        const activeEvent = world.activeEvents?.[0] || null;
        const activeFeature = activeEvent ? EVENT_LIBRARY[activeEvent.type] : null;
        const trafficObjective = world.highTrafficAlert
            ? `High Traffic Alert: lane ${world.player.laneIndex + 1}`
            : null;
        const trafficHint = world.highTrafficAlert
            ? `Dense traffic ahead. Shift to lane ${world.highTrafficAlert.recommendedLane + 1} where the SDN cloud reports lower load.`
            : null;
        const objectiveTitle =
            activeEvent?.objectiveLabel ||
            (activeFeature ? activeFeature.label : trafficObjective || 'Free Drive');
        const objectiveHint =
            activeEvent?.instruction ||
            (activeFeature
                ? activeFeature.hint
                : trafficHint || 'Press W or Up to move. The road stays still until you accelerate.');

        setHud({
            speed: Math.round(world.player.speed),
            distance: Math.round(world.distance),
            dodges: world.dodges,
            topSpeed: Math.round(world.topSpeed),
            lane: world.player.laneIndex + 1,
            elapsed: Math.floor(world.elapsed),
            score: Math.max(0, Math.round(world.score)),
            currentObjective: objectiveTitle,
            currentHint: objectiveHint,
        });
    }, []);

    const recordSimulationEvent = useCallback(
        async ({
            eventType,
            description,
            actionTaken,
            success,
            violationType,
            challanAmount,
            pointsEarned,
        }) => {
            if (!backendSessionIdRef.current) {
                return;
            }

            try {
                const response = await gameAPI.submitSimulationEvent(
                    backendSessionIdRef.current,
                    {
                        event_type: eventType,
                        description,
                        action_taken: actionTaken,
                        success,
                        points_earned: pointsEarned,
                        violation_type: violationType,
                        challan_amount: challanAmount,
                    }
                );

                if (response.data.coins_earned) {
                    setSessionStats((prev) => ({
                        ...prev,
                        coinsEarned: prev.coinsEarned + response.data.coins_earned,
                        currentBalance: response.data.balance_after_event,
                    }));
                    worldRef.current && (worldRef.current.coinsEarned += response.data.coins_earned);
                    pushLog(`Earned Rs ${response.data.coins_earned.toFixed(0)} for a successful clear.`, 'success');
                    const latestUser = userRef.current;
                    if (onUpdateUserRef.current && latestUser) {
                        onUpdateUserRef.current({
                            ...latestUser,
                            balance: response.data.balance_after_event,
                        });
                    }
                } else if (response.data.balance_after_event !== undefined) {
                    setSessionStats((prev) => ({
                        ...prev,
                        currentBalance: response.data.balance_after_event,
                    }));
                }

                if (response.data.challan_generated) {
                    setSessionStats((prev) => ({
                        ...prev,
                        challansIssued: prev.challansIssued + 1,
                        pendingFineTotal: prev.pendingFineTotal + (response.data.challan_amount || 0),
                    }));
                    pushLog(
                        `Challan issued: Rs ${response.data.challan_amount} for ${violationType}.`,
                        'error'
                    );
                    setAmbulanceSirenEnabled(false);
                    if (worldRef.current) {
                        worldRef.current.running = false;
                        updateEngineSound(0, worldRef.current.player.maxSpeed);
                    }
                    stopLoop();
                    setGameStatus('blocked');
                    setStatusMessage('A challan has been issued. You can restart the drive to improve your score, or pay the pending amount on the dashboard.');
                }
            } catch (error) {
                pushLog('Could not sync this event to the backend.', 'warning');
            }
        },
        [pushLog, setAmbulanceSirenEnabled, stopLoop, updateEngineSound]
    );

    const endBackendSession = useCallback(
        async (quiet = false) => {
            const sessionId = backendSessionIdRef.current;
            if (!sessionId) {
                return;
            }

            try {
                const response = await gameAPI.endGame(sessionId);
                setSessionStats((prev) => ({
                    ...prev,
                    currentBalance: response.data.balance_after_game,
                    coinsEarned: response.data.coins_earned ?? prev.coinsEarned,
                }));
                const latestUser = userRef.current;
                if (onUpdateUserRef.current && latestUser) {
                    onUpdateUserRef.current({
                        ...latestUser,
                        balance: response.data.balance_after_game,
                    });
                }
                if (!quiet) {
                    pushLog(response.data.message, 'success');
                }
            } catch (error) {
                if (!quiet) {
                    pushLog('Could not close the backend session cleanly.', 'warning');
                }
            } finally {
                backendSessionIdRef.current = null;
                setSessionStats((prev) => ({
                    ...prev,
                    backendSessionId: null,
                }));
            }
        },
        [pushLog]
    );

    const finishWithCrash = useCallback(() => {
        const world = worldRef.current;
        if (!world || world.crashed) {
            return;
        }

        world.running = false;
        world.crashed = true;
        setAmbulanceSirenEnabled(false);
        setGameStatus('crashed');
        setStatusMessage('Collision detected. Restart the drive to begin a fresh run.');
        updateEngineSound(0, world.player.maxSpeed);
        playEventSound('ROADBLOCK', 'violation');
        syncHud();
        stopLoop();
    }, [playEventSound, setAmbulanceSirenEnabled, stopLoop, syncHud, updateEngineSound]);

    const resolveFeatureEvent = useCallback(
        (event, success, actionTaken, override = {}) => {
            const world = worldRef.current;
            if (!world || !event || event.reported) {
                return;
            }

            event.reported = true;
            const config = EVENT_LIBRARY[event.type];
            const pointsEarned =
                override.pointsEarned !== undefined
                    ? override.pointsEarned
                    : success
                        ? config.rewardPoints
                        : config.penaltyPoints;

            world.score = Math.max(0, world.score + pointsEarned);
            world.activeEvents = (world.activeEvents || []).filter(
                (activeItem) => activeItem.id !== event.id
            );
            world.featureCooldown = success ? 2.4 : 1.9;
            if (event.type === 'AMBULANCE_APPROACH') {
                setAmbulanceSirenEnabled(false);
            }

            pushLog(
                `${config.label}: ${success ? 'cleared' : 'violation'}. ${actionTaken}`,
                success ? 'success' : 'error'
            );
            playEventSound(event.type, success ? 'success' : 'violation');

            recordSimulationEvent({
                eventType: event.type,
                description: override.description || config.hint,
                actionTaken,
                success,
                violationType: success ? null : config.violationType,
                challanAmount: success ? null : config.fineAmount,
                pointsEarned,
            });

            if (success && !world.violationInSession) {
                world.consecutiveSuccess = (world.consecutiveSuccess || 0) + 1;
                // Bonus for successful streaks
                if (world.consecutiveSuccess > 1) {
                    pushLog(`🔥 Success streak x${world.consecutiveSuccess}! Bonus points multiplied!`, 'success');
                }
            } else if (!success) {
                world.consecutiveSuccess = 0;
                world.violationInSession = true;
            }

            if (override.crashAfter) {
                finishWithCrash();
            }
        },
        [finishWithCrash, playEventSound, pushLog, recordSimulationEvent, setAmbulanceSirenEnabled]
    );

    const spawnFeatureIfNeeded = useCallback(() => {
        const world = worldRef.current;
        if (!world || world.player.speed < 24) {
            return;
        }

        if (world.featureCooldown > 0) {
            return;
        }

        if (!world.activeEvents) {
            world.activeEvents = [];
        }

        const activeCount = world.activeEvents.length;
        const parallelUnlocked = world.distance >= PARALLEL_EVENT_UNLOCK_DISTANCE;

        if (!parallelUnlocked && activeCount > 0) {
            return;
        }
        if (parallelUnlocked && activeCount >= 2) {
            return;
        }

        if (world.featureQueue.length === 0) {
            world.featureQueue = shuffle(FEATURE_SEQUENCE);
        }

        const enqueueEvent = (eventToAdd) => {
            if (!eventToAdd) {
                return;
            }
            world.activeEvents.push(eventToAdd);
            const eventConfig = EVENT_LIBRARY[eventToAdd.type];
            pushLog(`Incoming event: ${eventConfig.label}. ${eventConfig.hint}`);
            playEventSound(eventToAdd.type, 'incoming');
        };

        if (!parallelUnlocked) {
            const nextType = world.featureQueue.shift();
            enqueueEvent(createFeatureEvent(nextType, world.player.laneIndex));
            world.featureCooldown = 4.2;
            return;
        }

        if (activeCount === 0) {
            const [leftKey, rightKey] =
                PARALLEL_EVENT_PAIRS[Math.floor(Math.random() * PARALLEL_EVENT_PAIRS.length)];
            const leftOptions = getPairOptions(leftKey);
            const rightOptions = getPairOptions(rightKey);
            if (!leftOptions || !rightOptions) {
                world.featureCooldown = 2.2;
                return;
            }
            enqueueEvent(createFeatureEvent(leftOptions.type, world.player.laneIndex, leftOptions));
            enqueueEvent(createFeatureEvent(rightOptions.type, world.player.laneIndex, rightOptions));
            world.featureCooldown = 4.2;
            return;
        }

        const leadEvent = world.activeEvents[0];
        const leadKey = getPairKeyForEvent(leadEvent);
        const compatiblePairs = getPairsContaining(leadKey);
        const chosenPair =
            compatiblePairs[Math.floor(Math.random() * compatiblePairs.length)] || null;

        if (!chosenPair) {
            world.featureCooldown = 1.8;
            return;
        }

        const partnerKey = chosenPair[0] === leadKey ? chosenPair[1] : chosenPair[0];
        if (world.activeEvents.some((eventItem) => getPairKeyForEvent(eventItem) === partnerKey)) {
            world.featureCooldown = 1.6;
            return;
        }

        const partnerOptions = getPairOptions(partnerKey);
        if (!partnerOptions) {
            world.featureCooldown = 2;
            return;
        }
        enqueueEvent(createFeatureEvent(partnerOptions.type, world.player.laneIndex, partnerOptions));
        world.featureCooldown = 3.4;
    }, [playEventSound, pushLog]);

    const spawnTrafficIfNeeded = useCallback(() => {
        const world = worldRef.current;
        if (!world || world.player.speed < 18) {
            return;
        }

        if (world.trafficCooldown > 0) {
            return;
        }

        const car = createTrafficCar(world.player.speed);
        const overlap = world.trafficCars.some(
            (existing) =>
                existing.laneIndex === car.laneIndex &&
                existing.direction === car.direction &&
                Math.abs(existing.y - car.y) < 180
        );

        if (!overlap) {
            world.trafficCars.push(car);
        }

        const speedFactor = world.player.speed / world.player.maxSpeed;
        world.trafficCooldown = Math.max(0.24, 0.72 - speedFactor * 0.24 + Math.random() * 0.2);
    }, []);

    const updateFeatureEvent = useCallback(
        (event, scrollSpeed, deltaSeconds) => {
            const world = worldRef.current;
            if (!world || !event) {
                return;
            }

            const { player } = world;

            switch (event.type) {
                case 'TRAFFIC_LIGHT': {
                    event.y += scrollSpeed * deltaSeconds;
                    const stopLineY = event.y + 190;

                    if (
                        event.lightState === 'red' &&
                        stopLineY > player.y - 70 &&
                        stopLineY < player.y + 85 &&
                        player.speed <= 6
                    ) {
                        event.stoppedTime += deltaSeconds;
                        if (event.stoppedTime >= 0.55) {
                            event.lightState = 'green';
                            if (!event.greenLogged) {
                                event.greenLogged = true;
                                pushLog('Signal changed to green. You can move again.', 'success');
                            }
                        }
                    }

                    if (event.lightState === 'red' && stopLineY > player.y + 4 && player.speed > 12) {
                        resolveFeatureEvent(event, false, 'Ran through the red light without stopping.');
                    } else if (
                        event.lightState === 'green' &&
                        stopLineY > player.y + player.height + 16
                    ) {
                        resolveFeatureEvent(event, true, 'Stopped safely and moved on green.');
                    }
                    break;
                }
                case 'AMBULANCE_APPROACH': {
                    setAmbulanceSirenEnabled(true);
                    event.warningTimer += deltaSeconds;
                    const secondsLeft = Math.max(0, event.graceDuration - event.warningTimer);
                    event.instruction = event.cleared
                        ? 'Ambulance lane cleared. Hold your lane while it passes.'
                        : `Ambulance approaching. Change lane within ${secondsLeft.toFixed(1)} seconds.`;

                    const graceFactor = Math.min(event.warningTimer / event.graceDuration, 1);
                    const ambulanceSpeed = Math.max(120, player.speed * 0.85 + 90 + graceFactor * 70);
                    event.ambulanceY -= ambulanceSpeed * deltaSeconds;

                    if (
                        player.laneIndex !== event.laneIndex &&
                        event.ambulanceY < player.y + 120 &&
                        event.ambulanceY > player.y - 100
                    ) {
                        event.cleared = true;
                    }

                    if (
                        event.warningTimer >= event.graceDuration &&
                        event.ambulanceY <= player.y + player.height &&
                        player.laneIndex === event.laneIndex
                    ) {
                        resolveFeatureEvent(event, false, 'Failed to clear the lane within the 3-second ambulance window.');
                    } else if (event.cleared && event.ambulanceY < -120) {
                        resolveFeatureEvent(event, true, 'Changed lane and let the ambulance pass.');
                    }
                    break;
                }
                case 'OVERSPEED_ZONE': {
                    event.y += scrollSpeed * deltaSeconds;
                    const zoneTop = event.y + 110;
                    const zoneBottom = event.y + 310;
                    const playerFront = player.y + 24;

                    // VEHICLE-SPECIFIC SPEED LIMITS: Some vehicles should be faster/slower
                    // Get vehicle base speed limit from theme (30-40 normally)
                    let adjustedSpeedLimit = event.speedLimit;

                    // Add vehicle type modifiers
                    const vehicleType = world.profile.label;
                    if (vehicleType.includes('Sports')) {
                        adjustedSpeedLimit = event.speedLimit + 5; // Sports cars get 5 km/h buffer
                    } else if (vehicleType.includes('SUV')) {
                        adjustedSpeedLimit = event.speedLimit - 2; // SUVs must be stricter
                    }
                    // Basic Sedan and Electric Car use standard limits

                    event.instruction =
                        event.zoneTheme === 'school'
                            ? `School zone live. Keep below ${adjustedSpeedLimit} km/h and watch for students.`
                            : `Hospital zone live. Keep below ${adjustedSpeedLimit} km/h and leave room for emergency traffic.`;

                    // Check overspeed with adjusted limit
                    if (zoneTop <= playerFront && zoneBottom >= playerFront) {
                        if (player.speed > adjustedSpeedLimit) {
                            event.overspeedDetected = true;
                        }
                    }

                    if (zoneTop > player.y + player.height + 24) {
                        if (event.overspeedDetected) {
                            resolveFeatureEvent(event, false, `Stayed above ${adjustedSpeedLimit} km/h in the monitored zone.`);
                        } else {
                            resolveFeatureEvent(event, true, `Held the car under ${adjustedSpeedLimit} km/h through the zone.`);
                        }
                    }
                    break;
                }

                case 'ROADBLOCK': {
                    event.y += scrollSpeed * deltaSeconds;
                    const blockY = event.y + 175;

                    if (
                        blockY > player.y + 10 &&
                        blockY < player.y + player.height &&
                        player.laneIndex === event.laneIndex
                    ) {
                        resolveFeatureEvent(event, false, 'Drove directly into the blocked lane.', {
                            crashAfter: true,
                        });
                    } else if (blockY > player.y + player.height + 36) {
                        resolveFeatureEvent(event, true, 'Changed lanes before the roadblock closed the lane.');
                    }
                    break;
                }
                case 'UTURN_RESTRICTION': {
                    event.y += scrollSpeed * deltaSeconds;
                    const decisionY = event.y + 160;

                    if (
                        decisionY > player.y - 10 &&
                        decisionY < player.y + player.height &&
                        player.laneIndex === 0
                    ) {
                        resolveFeatureEvent(event, false, 'Moved into the turn pocket despite the no U-turn sign.');
                    } else if (decisionY > player.y + player.height + 28) {
                        resolveFeatureEvent(event, true, 'Stayed on the through lane and ignored the U-turn pocket.');
                    }
                    break;
                }
                case 'ZEBRA_CROSSING': {
                    event.y += scrollSpeed * deltaSeconds;
                    const crossingBounds = getZebraCrossingBounds(event);
                    const playerFrontY = player.y + 8;
                    const playerInsideCrossingArea =
                        player.y < crossingBounds.bottom && player.y + player.height > crossingBounds.top;
                    const playerInStopZone =
                        playerFrontY >= crossingBounds.stopZoneTop && playerFrontY <= crossingBounds.stopZoneBottom;
                    const crossingPassed =
                        crossingBounds.bottom > player.y + player.height + ZEBRA_PASS_MARGIN;
                    const crossingApproaching = crossingBounds.top < player.y + 170;

                    if (!event.released) {
                        const timeRemaining = Math.max(0, ZEBRA_REQUIRED_STOP_SECONDS - event.stoppedTime);
                        event.instruction = crossingApproaching
                            ? `Stop in the highlighted zone before the crossing for ${timeRemaining.toFixed(1)} more seconds.`
                            : 'Zebra crossing ahead. Prepare to stop before the crossing area.';
                    } else {
                        event.instruction = 'Pedestrians cleared. Proceed when ready.';
                    }

                    if (!event.released && playerInStopZone && player.speed <= 5) {
                        event.stoppedTime += deltaSeconds;
                        if (event.stoppedTime >= ZEBRA_REQUIRED_STOP_SECONDS) {
                            event.released = true;
                            event.instruction = 'Pedestrians crossed safely. Continue through the zebra area.';
                            pushLog('Zebra crossing clear granted. Continue ahead.', 'success');
                        }
                    }

                    if (playerInsideCrossingArea && !event.released && player.speed > 2) {
                        resolveFeatureEvent(event, false, 'Entered the zebra crossing area before completing the required stop.');
                    } else if (crossingPassed) {
                        if (event.released) {
                            resolveFeatureEvent(event, true, 'Stopped before the zebra crossing area and then passed safely.');
                        } else {
                            resolveFeatureEvent(event, false, 'Passed the zebra crossing area without completing the required stop.');
                        }
                    }
                    break;
                }
            default:
    break;
}
    },
[pushLog, resolveFeatureEvent, setAmbulanceSirenEnabled]
);

const updateWorld = useCallback(
    (deltaSeconds) => {
        const world = worldRef.current;
        if (!world || !world.running) {
            return;
        }

        const { player } = world;
        const keys = keysRef.current;
        const laneLock = laneLockRef.current;

        if (keys.accelerate) {
            player.speed += player.acceleration * deltaSeconds;
        } else {
            player.speed -= 38 * deltaSeconds;
        }

        if (keys.brake) {
            player.speed -= player.braking * deltaSeconds;
        }

        player.speed = Math.max(0, Math.min(player.speed, player.maxSpeed));
        updateEngineSound(player.speed, player.maxSpeed);

        if (keys.left && !laneLock.left) {
            player.laneIndex = Math.max(0, player.laneIndex - 1);
            player.targetX = getLaneX(player.laneIndex, player.width);
            laneLock.left = true;
            pushLog(`Shifted into lane ${player.laneIndex + 1}.`);
        }
        if (!keys.left) {
            laneLock.left = false;
        }

        if (keys.right && !laneLock.right) {
            player.laneIndex = Math.min(LANE_COUNT - 1, player.laneIndex + 1);
            player.targetX = getLaneX(player.laneIndex, player.width);
            laneLock.right = true;
            pushLog(`Shifted into lane ${player.laneIndex + 1}.`);
        }
        if (!keys.right) {
            laneLock.right = false;
        }

        player.x += (player.targetX - player.x) * Math.min(player.handling * deltaSeconds, 1);
        world.elapsed += deltaSeconds;
        world.topSpeed = Math.max(world.topSpeed, player.speed);

        const scrollSpeed = player.speed * 2.35;
        world.laneDashOffset = (world.laneDashOffset + scrollSpeed * deltaSeconds) % 48;
        world.distance += player.speed * deltaSeconds * 0.28;
        world.score += player.speed * deltaSeconds * 0.18;

        world.trafficCooldown -= deltaSeconds;
        world.featureCooldown -= deltaSeconds;

        spawnTrafficIfNeeded();
        spawnFeatureIfNeeded();

        const trafficSpeedMultiplier =
            world.distance >= TRAFFIC_SPEED_BOOST_DISTANCE ? TRAFFIC_SPEED_BOOST_FACTOR : 1;

        world.trafficCars = world.trafficCars.filter((trafficCar) => {
            if (trafficCar.direction === 'same') {
                const relativeSpeed =
                    (player.speed - trafficCar.cruiseSpeed * trafficSpeedMultiplier) * 2.2;
                trafficCar.y += relativeSpeed * deltaSeconds;
            } else {
                trafficCar.y +=
                    (scrollSpeed + trafficCar.cruiseSpeed * 1.3 * trafficSpeedMultiplier) *
                    deltaSeconds;
            }

            if (
                rectsOverlap(
                    player.x,
                    player.y,
                    player.width,
                    player.height,
                    trafficCar.x,
                    trafficCar.y,
                    trafficCar.width,
                    trafficCar.height
                )
            ) {
                pushLog('Traffic collision detected.', 'error');
                finishWithCrash();
                return false;
            }

            if (
                !trafficCar.passed &&
                trafficCar.direction === 'same' &&
                trafficCar.y > player.y + player.height
            ) {
                trafficCar.passed = true;
                world.dodges += 1;
                world.score += 55;
            }

            return (
                trafficCar.y < CANVAS_HEIGHT + 140 &&
                trafficCar.y + trafficCar.height > -160
            );
        });

        const congestionCandidates = world.trafficCars.filter(
            (trafficCar) =>
                trafficCar.direction === 'same' &&
                trafficCar.laneIndex === player.laneIndex &&
                trafficCar.y < player.y - 24 &&
                trafficCar.y > player.y - 260
        );
        if (congestionCandidates.length >= 2) {
            const adjacentLanes = getAdjacentLaneOrder(player.laneIndex);
            const recommendedLane =
                adjacentLanes.sort((leftLane, rightLane) => {
                    const leftCount = world.trafficCars.filter(
                        (trafficCar) =>
                            trafficCar.direction === 'same' &&
                            trafficCar.laneIndex === leftLane &&
                            trafficCar.y < player.y - 24 &&
                            trafficCar.y > player.y - 260
                    ).length;
                    const rightCount = world.trafficCars.filter(
                        (trafficCar) =>
                            trafficCar.direction === 'same' &&
                            trafficCar.laneIndex === rightLane &&
                            trafficCar.y < player.y - 24 &&
                            trafficCar.y > player.y - 260
                    ).length;
                    return leftCount - rightCount;
                })[0] ?? player.laneIndex;

            if (
                !world.highTrafficAlert ||
                world.highTrafficAlert.recommendedLane !== recommendedLane ||
                world.highTrafficAlert.lane !== player.laneIndex
            ) {
                pushLog(`High traffic ahead. Shift toward lane ${recommendedLane + 1}.`, 'warning');
            }

            world.highTrafficAlert = {
                lane: player.laneIndex,
                recommendedLane,
                trafficCount: congestionCandidates.length,
            };
        } else {
            world.highTrafficAlert = null;
        }

        if (!world.activeEvents) {
            world.activeEvents = [];
        }
        if (world.activeEvents.length > 0) {
            [...world.activeEvents].forEach((activeItem) => {
                updateFeatureEvent(activeItem, scrollSpeed, deltaSeconds);
            });
        }

        const ambulanceStillActive = world.activeEvents.some(
            (activeItem) => activeItem.type === 'AMBULANCE_APPROACH'
        );
        setAmbulanceSirenEnabled(ambulanceStillActive);
    },
    [finishWithCrash, pushLog, setAmbulanceSirenEnabled, spawnFeatureIfNeeded, spawnTrafficIfNeeded, updateEngineSound, updateFeatureEvent]
);

const drawWorld = useCallback(() => {
    const canvas = canvasRef.current;
    const world = worldRef.current;
    if (!canvas || !world) {
        return;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    sky.addColorStop(0, '#08111b');
    sky.addColorStop(1, '#03070b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const towerNodes = getTowerNodes(world);
    const nearestTower = getNearestTower(towerNodes, world.player.x + world.player.width / 2, world.player.y + world.player.height / 2);

    ctx.fillStyle = '#18232c';
    ctx.fillRect(0, 0, ROAD_LEFT, CANVAS_HEIGHT);
    ctx.fillRect(ROAD_RIGHT, 0, CANVAS_WIDTH - ROAD_RIGHT, CANVAS_HEIGHT);

    ctx.fillStyle = '#32452f';
    ctx.fillRect(0, CANVAS_HEIGHT - 180, ROAD_LEFT, 180);
    ctx.fillRect(ROAD_RIGHT, CANVAS_HEIGHT - 180, CANVAS_WIDTH - ROAD_RIGHT, 180);

    drawRoadsideNetwork(ctx, towerNodes, world, nearestTower);

    ctx.fillStyle = '#2c3138';
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, CANVAS_HEIGHT);

    ctx.strokeStyle = '#f0df7b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT + 1, 0);
    ctx.lineTo(ROAD_LEFT + 1, CANVAS_HEIGHT);
    ctx.moveTo(ROAD_RIGHT - 1, 0);
    ctx.lineTo(ROAD_RIGHT - 1, CANVAS_HEIGHT);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 24]);
    for (let lane = 1; lane < LANE_COUNT; lane += 1) {
        const laneX = ROAD_LEFT + lane * LANE_WIDTH;
        ctx.lineDashOffset = world.laneDashOffset;
        ctx.beginPath();
        ctx.moveTo(laneX, 0);
        ctx.lineTo(laneX, CANVAS_HEIGHT);
        ctx.stroke();
    }
    ctx.setLineDash([]);

    if (world.activeEvents?.length) {
        world.activeEvents.forEach((activeItem) => {
            drawFeatureEvent(ctx, activeItem, world.player);
        });
    }

    world.trafficCars.forEach((trafficCar) => {
        drawTrafficVehicle(ctx, trafficCar);
    });

    drawCar(ctx, world.player.x, world.player.y, world.player.width, world.player.height, world.profile.color, world.profile.accent);
    if (nearestTower) {
        drawVehicleNetworkLink(ctx, world.player, nearestTower);
    }

    ctx.fillStyle = 'rgba(3, 7, 11, 0.82)';
    ctx.fillRect(18, 18, 260, 124);
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.28)';
    ctx.strokeRect(18, 18, 260, 124);

    ctx.fillStyle = '#00d4ff';
    ctx.font = '600 18px Segoe UI';
    ctx.fillText(`${world.profile.label} profile`, 34, 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 36px Segoe UI';
    ctx.fillText(`${Math.round(world.player.speed)} km/h`, 34, 88);

    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.font = '500 14px Segoe UI';
    ctx.fillText(`Distance ${Math.round(world.distance)} m`, 34, 114);
    ctx.fillText(`Score ${Math.max(0, Math.round(world.score))}`, 150, 114);

    drawCloudController(ctx, world, nearestTower);

    if (world.crashed) {
        ctx.fillStyle = 'rgba(3, 4, 8, 0.6)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = '#ff6b6b';
        ctx.font = '700 44px Segoe UI';
        ctx.fillText('Drive interrupted', CANVAS_WIDTH / 2 - 150, CANVAS_HEIGHT / 2 - 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = '500 20px Segoe UI';
        ctx.fillText('Restart the run to open a fresh backend session.', CANVAS_WIDTH / 2 - 188, CANVAS_HEIGHT / 2 + 24);
    }
}, []);

const animate = useCallback(
    (timestamp) => {
        if (!lastFrameRef.current) {
            lastFrameRef.current = timestamp;
        }

        const deltaSeconds = Math.min((timestamp - lastFrameRef.current) / 1000, 0.045);
        lastFrameRef.current = timestamp;

        updateWorld(deltaSeconds);
        drawWorld();

        if (timestamp - uiRefreshRef.current >= UI_REFRESH_MS) {
            uiRefreshRef.current = timestamp;
            syncHud();
        }

        if (worldRef.current?.running) {
            animationRef.current = requestAnimationFrame(animate);
        }
    },
    [drawWorld, syncHud, updateWorld]
);

const beginDriveSession = useCallback(
    async (activeVehicle, quiet = false) => {
        if (!activeVehicle) {
            return;
        }

        const requestId = startRequestRef.current + 1;
        startRequestRef.current = requestId;
        isStartingSessionRef.current = true;

        stopLoop();
        setAmbulanceSirenEnabled(false);
        updateEngineSound(0, getVehicleProfile(activeVehicle.vehicle_type).maxSpeed);
        setGameStatus('loading');
        setStatusMessage('Opening backend driving session...');
        await endBackendSession(true);

        try {
            const response = await gameAPI.startGame();
            if (startRequestRef.current !== requestId) {
                return;
            }
            backendSessionIdRef.current = response.data.session_id;
            const recoveryMode = Boolean(response.data.recovery_mode);
            const recoveryPendingAmount = response.data.pending_amount || 0;

            worldRef.current = createWorld(getVehicleProfile(activeVehicle.vehicle_type));
            lastFrameRef.current = 0;
            uiRefreshRef.current = 0;

            setSessionStats({
                challansIssued: 0,
                pendingFineTotal: 0,
                backendSessionId: response.data.session_id,
                coinsEarned: 0,
                currentBalance: userRef.current?.balance || 0,
                recoveryMode,
                recoveryPendingAmount,
            });
            setGameStatus('ready');
            setStatusMessage(
                recoveryMode
                    ? `Recovery mode active: earn coins to clear pending challans (Rs ${Math.round(recoveryPendingAmount)}).`
                    : 'Press W or Up to start moving. The road stays still until then.'
            );
            setActivityLog([
                createLogEntry(
                    recoveryMode
                        ? `Recovery mode active. Pending challans: Rs ${Math.round(recoveryPendingAmount)}.`
                        : 'Session ready. Press W or Up to start moving.'
                ),
                createLogEntry(`Loaded ${activeVehicle.vehicle_name}.`),
            ]);

            syncHud();
            drawWorld();
            animationRef.current = requestAnimationFrame(animate);

            if (!quiet) {
                pushLog('Fresh backend session created.', 'success');
            }
        } catch (error) {
            if (startRequestRef.current !== requestId) {
                return;
            }
            setGameStatus('blocked');
            setStatusMessage(error.response?.data?.detail || 'Could not start the backend session. Check the API server.');
            pushLog(error.response?.data?.detail || 'Backend session startup failed.', 'error');
        } finally {
            if (startRequestRef.current === requestId) {
                isStartingSessionRef.current = false;
            }
        }
    },
    [animate, drawWorld, endBackendSession, pushLog, setAmbulanceSirenEnabled, stopLoop, syncHud, updateEngineSound]
);

useEffect(() => {
    const activeUserId = user?.id;
    if (!activeUserId) {
        navigate('/');
        return undefined;
    }

    let cancelled = false;

    const loadVehicleAndSession = async () => {
        setGameStatus('loading');
        setStatusMessage('Checking your garage...');

        try {
            const response = await vehicleAPI.getVehicles();
            if (cancelled) {
                return;
            }

            const ownedVehicles = response.data || [];
            const activeVehicle = ownedVehicles.find((vehicle) => vehicle.is_selected) || ownedVehicles[0];

            if (!activeVehicle) {
                setGameStatus('blocked');
                setStatusMessage('Buy and select a vehicle before entering the simulation.');
                pushLog('No selected vehicle found. Head to the shop first.', 'warning');
                return;
            }

            setSelectedVehicle(activeVehicle);
            await beginDriveSession(activeVehicle, true);
        } catch (error) {
            if (!cancelled) {
                setGameStatus('blocked');
                setStatusMessage('Could not load your vehicle inventory.');
                pushLog('Vehicle lookup failed. Make sure the backend is running.', 'error');
            }
        }
    };

    loadVehicleAndSession();

    return () => {
        cancelled = true;
        startRequestRef.current += 1;
        isStartingSessionRef.current = false;
        setAmbulanceSirenEnabled(false);
        const profileMax = worldRef.current?.player?.maxSpeed || VEHICLE_PROFILES.basic_sedan.maxSpeed;
        updateEngineSound(0, profileMax);
        stopLoop();
        endBackendSession(true);
    };
}, [beginDriveSession, endBackendSession, navigate, pushLog, setAmbulanceSirenEnabled, stopLoop, updateEngineSound, user?.id]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
                event.preventDefault();
            }
            activateAudio();

            if (event.code === 'ArrowUp' || event.code === 'KeyW') keysRef.current.accelerate = true;
            if (event.code === 'ArrowDown' || event.code === 'KeyS') keysRef.current.brake = true;
            if (event.code === 'ArrowLeft' || event.code === 'KeyA') keysRef.current.left = true;
            if (event.code === 'ArrowRight' || event.code === 'KeyD') keysRef.current.right = true;
    };

    const handleKeyUp = (event) => {
        if (event.code === 'ArrowUp' || event.code === 'KeyW') keysRef.current.accelerate = false;
        if (event.code === 'ArrowDown' || event.code === 'KeyS') keysRef.current.brake = false;
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') keysRef.current.left = false;
        if (event.code === 'ArrowRight' || event.code === 'KeyD') keysRef.current.right = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
    };
}, [activateAudio]);

const handleRestart = async () => {
    activateAudio();
    if (isStartingSessionRef.current || gameStatus === 'loading') {
        return;
    }
    if (selectedVehicle) {
        await beginDriveSession(selectedVehicle);
    }
};

const handleReturnToDashboard = async () => {
    setAmbulanceSirenEnabled(false);
    updateEngineSound(0, selectedProfile.maxSpeed);
    await endBackendSession(true);
    navigate('/dashboard');
};

const hudCards = [
    { label: 'Speed', value: `${hud.speed} km/h`, accent: '#00d4ff' },
    { label: 'Distance', value: `${hud.distance} m`, accent: '#ffffff' },
    { label: 'Dodges', value: hud.dodges, accent: '#8aff80' },
    { label: 'Top Speed', value: `${hud.topSpeed} km/h`, accent: '#ffd166' },
    { label: 'Lane', value: hud.lane, accent: '#ae7dff' },
    { label: 'Score', value: hud.score, accent: '#ff8b6b' },
];

const showInstructionPopup =
    gameStatus === 'ready' &&
    (hud.currentObjective !== 'Free Drive' || hud.speed === 0);

return (
    <div style={styles.page}>
        <div style={styles.hero}>
            <div>
                <p style={styles.kicker}>Phase 2 playground</p>
                <h1 style={styles.title}>2D rule-aware driving simulation</h1>
                <p style={styles.subtitle}>
                    Traffic lights, ambulance priority, overspeed zones, roadblocks, no U-turn pockets, and zebra crossings are now part of the scene. Violations are synced to the backend challan system.
                </p>
            </div>
            <div style={styles.heroBadge}>
                <span style={styles.heroBadgeLabel}>Backend Session</span>
                <span style={styles.heroBadgeValue}>{sessionStats.backendSessionId || 'Not ready'}</span>
                {sessionStats.recoveryMode && (
                    <span style={styles.recoveryBadge}>Recovery Mode Active</span>
                )}
            </div>
        </div>

        <div style={styles.layout}>
            <section style={styles.simPanel}>
                <div style={styles.canvasShell}>
                    <canvas ref={canvasRef} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} style={styles.canvas} />

                    {showInstructionPopup && (
                        <div style={styles.instructionPopup}>
                            <p style={styles.instructionTag}>Live instruction</p>
                            <h3 style={styles.instructionTitle}>{hud.currentObjective}</h3>
                            <p style={styles.instructionText}>{hud.currentHint}</p>
                        </div>
                    )}

                    {(gameStatus === 'loading' || gameStatus === 'blocked') && (
                        <div style={styles.overlay}>
                            <h2 style={styles.overlayTitle}>{gameStatus === 'loading' ? 'Preparing simulation' : 'Simulation locked'}</h2>
                            <p style={styles.overlayText}>{statusMessage}</p>
                            {gameStatus === 'blocked' && (
                                <button
                                    style={styles.overlayButton}
                                    onClick={() => navigate(statusMessage.toLowerCase().includes('challan') ? '/dashboard' : '/shop')}
                                >
                                    {statusMessage.toLowerCase().includes('challan') ? 'Open dashboard' : 'Open vehicle shop'}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div style={styles.controlsRow}>
                    <div style={styles.controlCard}>
                        <p style={styles.controlLabel}>Vehicle</p>
                        <h3 style={styles.controlValue}>{selectedVehicle ? selectedProfile.label : 'No vehicle selected'}</h3>
                        <p style={styles.controlHint}>{statusMessage}</p>
                    </div>
                    <div style={styles.controlCard}>
                        <p style={styles.controlLabel}>Controls</p>
                        <h3 style={styles.controlValue}>W or Up starts motion</h3>
                        <p style={styles.controlHint}>A,D or Left,Right changes lanes. S or Down brakes. The road does not move until you accelerate.</p>
                    </div>
                </div>

                <div style={styles.hudGrid}>
                    {hudCards.map((card) => (
                        <div key={card.label} style={styles.hudCard}>
                            <p style={styles.hudLabel}>{card.label}</p>
                            <p style={{ ...styles.hudValue, color: card.accent }}>{card.value}</p>
                        </div>
                    ))}
                </div>
            </section>

            <aside style={styles.sidebar}>
                <div style={styles.sidebarCard}>
                    <h2 style={styles.sidebarTitle}>Current objective</h2>
                    <p style={styles.sidebarHeadline}>{hud.currentObjective}</p>
                    <p style={styles.sidebarText}>{hud.currentHint}</p>
                </div>

                <div style={styles.sidebarCard}>
                    <h2 style={styles.sidebarTitle}>Challenge summary</h2>
                    <div style={styles.legendList}>
                        <div style={styles.legendRow}><span style={styles.legendKey}>Session</span><span style={styles.legendText}>{sessionStats.backendSessionId || 'Pending'}</span></div>
                        <div style={styles.legendRow}><span style={styles.legendKey}>Challans</span><span style={styles.legendText}>{sessionStats.challansIssued}</span></div>
                        <div style={styles.legendRow}><span style={styles.legendKey}>Pending fines</span><span style={styles.legendText}>Rs {sessionStats.pendingFineTotal.toFixed(0)}</span></div>
                        <div style={styles.legendRow}><span style={styles.legendKey}>Coins earned</span><span style={styles.legendText}>Rs {sessionStats.coinsEarned.toFixed(0)}</span></div>
                        <div style={styles.legendRow}><span style={styles.legendKey}>Wallet</span><span style={styles.legendText}>Rs {sessionStats.currentBalance.toFixed(0)}</span></div>
                        {sessionStats.recoveryMode && (
                            <div style={styles.legendRow}>
                                <span style={styles.legendKey}>Recovery mode</span>
                                <span style={styles.legendText}>
                                    <span style={styles.recoveryPill}>Active</span> Pending challans: Rs {sessionStats.recoveryPendingAmount.toFixed(0)}
                                </span>
                            </div>
                        )}
                        <div style={styles.legendRow}><span style={styles.legendKey}>Controls</span><span style={styles.legendText}>W, A, S, D and arrows</span></div>
                    </div>
                </div>

                <div style={styles.sidebarCard}>
                    <h2 style={styles.sidebarTitle}>Activity log</h2>
                    <div style={styles.logList}>
                        {activityLog.map((entry) => (
                            <div
                                key={entry.id}
                                style={{
                                    ...styles.logItem,
                                    borderColor: entry.tone === 'error' ? '#ff5d5d' : entry.tone === 'success' ? '#79ff85' : entry.tone === 'warning' ? '#ffd166' : '#00d4ff',
                                }}
                            >
                                {entry.message}
                            </div>
                        ))}
                    </div>
                </div>

                <div style={styles.sidebarCard}>
                    <h2 style={styles.sidebarTitle}>Session controls</h2>
                    <div style={styles.buttonStack}>
                        <button style={styles.primaryButton} onClick={handleRestart} disabled={gameStatus === 'loading'}>Restart drive</button>
                        <button style={styles.secondaryButton} onClick={handleReturnToDashboard}>Return to dashboard</button>
                    </div>
                </div>
            </aside>
        </div>
    </div>
);
}

function drawFeatureEvent(ctx, event, player) {
    if (event.type === 'TRAFFIC_LIGHT') drawTrafficLight(ctx, event);
    if (event.type === 'AMBULANCE_APPROACH') drawAmbulanceEvent(ctx, event, player);
    if (event.type === 'OVERSPEED_ZONE') drawOverspeedZone(ctx, event);
    if (event.type === 'ROADBLOCK') drawRoadblock(ctx, event);
    if (event.type === 'UTURN_RESTRICTION') drawUTurnRestriction(ctx, event);
    if (event.type === 'ZEBRA_CROSSING') drawZebraCrossing(ctx, event);
}

function drawTrafficLight(ctx, event) {
    const poleX = ROAD_RIGHT + 28;
    const housingY = event.y + 60;
    const stopLineY = event.y + 190;
    ctx.fillStyle = '#d8e0e7';
    ctx.fillRect(ROAD_LEFT, stopLineY, ROAD_WIDTH, 8);
    ctx.fillStyle = '#4b5a66';
    ctx.fillRect(poleX, housingY, 8, 140);
    ctx.fillStyle = '#111820';
    roundRect(ctx, poleX - 18, housingY - 6, 44, 86, 12);
    ctx.fill();
    ['red', 'amber', 'green'].forEach((colorName, index) => {
        ctx.beginPath();
        ctx.arc(poleX + 4, housingY + 16 + index * 24, 8, 0, Math.PI * 2);
        ctx.fillStyle = event.lightState === colorName ? (colorName === 'red' ? '#ff5d5d' : colorName === 'amber' ? '#ffd166' : '#79ff85') : '#2a3137';
        ctx.fill();
    });
}

function drawAmbulanceEvent(ctx, event, player) {
    const carX = getLaneX(event.laneIndex, 54);
    drawCar(ctx, carX, event.ambulanceY, 54, 102, '#ffffff', '#cff6ff');
    ctx.fillStyle = '#d7263d';
    ctx.fillRect(carX + 14, event.ambulanceY + 18, 26, 10);
    ctx.fillRect(carX + 22, event.ambulanceY + 10, 10, 26);
    ctx.fillStyle = '#4fd3ff';
    ctx.fillRect(carX + 10, event.ambulanceY + 6, 12, 6);
    ctx.fillRect(carX + 32, event.ambulanceY + 6, 12, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT, player.y + 48);
    ctx.lineTo(ROAD_RIGHT, player.y + 48);
    ctx.stroke();
    ctx.setLineDash([]);

    const badgeX = Math.min(ROAD_RIGHT + 18, CANVAS_WIDTH - 196);
    ctx.fillStyle = 'rgba(8, 17, 25, 0.92)';
    roundRect(ctx, badgeX, 94, 178, 54, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 211, 255, 0.45)';
    ctx.stroke();
    ctx.fillStyle = '#dff8ff';
    ctx.font = '600 13px Segoe UI';
    ctx.fillText('Emergency ETA', badgeX + 18, 116);
    ctx.fillStyle = '#4fd3ff';
    ctx.font = '700 20px Segoe UI';
    ctx.fillText(`${Math.max(0, event.graceDuration - event.warningTimer).toFixed(1)} s`, badgeX + 18, 138);
}

function drawOverspeedZone(ctx, event) {
    const zoneTop = event.y + 110;
    ctx.fillStyle = 'rgba(255, 209, 102, 0.18)';
    ctx.fillRect(ROAD_LEFT, zoneTop, ROAD_WIDTH, 200);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.strokeRect(ROAD_LEFT + 10, zoneTop, ROAD_WIDTH - 20, 200);
    drawSign(ctx, ROAD_LEFT - 52, zoneTop + 20, `${event.speedLimit}`);
    drawSign(ctx, ROAD_RIGHT + 20, zoneTop + 20, `${event.speedLimit}`);
    if (event.zoneTheme === 'school') {
        drawSchoolZone(ctx, ROAD_LEFT - 132, zoneTop + 18);
        drawSchoolZone(ctx, ROAD_RIGHT + 56, zoneTop + 18);
    } else {
        drawHospitalZone(ctx, ROAD_LEFT - 132, zoneTop + 18);
        drawHospitalZone(ctx, ROAD_RIGHT + 56, zoneTop + 18);
    }
}

function drawRoadblock(ctx, event) {
    const barrierY = event.y + 170;
    const barrierX = getLaneX(event.laneIndex, 78) - 12;
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(barrierX, barrierY, 78, 40);
    ctx.fillStyle = '#ef476f';
    for (let stripe = 0; stripe < 5; stripe += 1) {
        ctx.beginPath();
        ctx.moveTo(barrierX + stripe * 16, barrierY + 40);
        ctx.lineTo(barrierX + stripe * 16 + 12, barrierY);
        ctx.lineTo(barrierX + stripe * 16 + 18, barrierY);
        ctx.lineTo(barrierX + stripe * 16 + 6, barrierY + 40);
        ctx.closePath();
        ctx.fill();
    }
}

function drawUTurnRestriction(ctx, event) {
    const markerY = event.y + 140;
    const leftLaneCenter = ROAD_LEFT + LANE_WIDTH / 2;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(leftLaneCenter, markerY + 70);
    ctx.lineTo(leftLaneCenter, markerY + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(leftLaneCenter + 18, markerY + 10, 18, Math.PI, Math.PI * 2, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(leftLaneCenter + 18, markerY - 8);
    ctx.lineTo(leftLaneCenter + 5, markerY - 2);
    ctx.lineTo(leftLaneCenter + 14, markerY + 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    drawNoUTurnSign(ctx, ROAD_RIGHT + 24, markerY + 26);
}

function drawZebraCrossing(ctx, event) {
    const crossingBounds = getZebraCrossingBounds(event);
    const startY = crossingBounds.top;

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(ROAD_LEFT + 20, crossingBounds.top - 1, ROAD_WIDTH - 40, ZEBRA_AREA_HEIGHT + 2);

    for (let stripe = 0; stripe < ZEBRA_STRIPE_COUNT; stripe += 1) {
        ctx.fillStyle = stripe % 2 === 0 ? '#ffffff' : 'rgba(255,255,255,0.18)';
        ctx.fillRect(ROAD_LEFT + 24, startY + stripe * ZEBRA_STRIPE_PITCH, ROAD_WIDTH - 48, ZEBRA_STRIPE_HEIGHT);
    }

    ctx.fillStyle = 'rgba(255, 209, 102, 0.2)';
    ctx.fillRect(ROAD_LEFT + 24, crossingBounds.stopZoneTop, ROAD_WIDTH - 48, crossingBounds.stopZoneBottom - crossingBounds.stopZoneTop);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ROAD_LEFT + 24, crossingBounds.stopZoneTop, ROAD_WIDTH - 48, crossingBounds.stopZoneBottom - crossingBounds.stopZoneTop);

    ctx.fillStyle = '#111820';
    ctx.beginPath();
    ctx.arc(ROAD_LEFT - 28, startY + 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(ROAD_LEFT - 31, startY + 38, 6, 26);
    ctx.fillRect(ROAD_LEFT - 46, startY + 44, 16, 5);
    ctx.fillRect(ROAD_LEFT - 26, startY + 44, 16, 5);

    ctx.fillStyle = event.released ? '#79ff85' : '#ffd166';
    roundRect(ctx, ROAD_RIGHT + 22, startY + 6, 150, 44, 14);
    ctx.fill();
    ctx.fillStyle = '#041018';
    ctx.font = '700 13px Segoe UI';
    ctx.fillText(
        event.released ? 'Pedestrians cleared' : `Stop ${ZEBRA_REQUIRED_STOP_SECONDS.toFixed(1)}s`,
        ROAD_RIGHT + 34,
        startY + 32
    );
}

function drawNoUTurnSign(ctx, x, y) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d7263d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 14);
    ctx.lineTo(x + 14, y - 14);
    ctx.stroke();
}

function drawSign(ctx, x, y, label) {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, x, y, 34, 42, 10);
    ctx.fill();
    ctx.strokeStyle = '#ff5d5d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#111820';
    ctx.font = '700 18px Segoe UI';
    ctx.fillText(label, x + 6, y + 27);
}

function drawSchoolZone(ctx, x, y) {
    ctx.fillStyle = '#f2d8a7';
    roundRect(ctx, x, y + 22, 68, 58, 10);
    ctx.fill();
    ctx.fillStyle = '#d95d39';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 26);
    ctx.lineTo(x + 34, y - 4);
    ctx.lineTo(x + 72, y + 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3426';
    ctx.fillRect(x + 28, y + 52, 14, 28);
    ctx.fillRect(x + 10, y + 42, 12, 12);
    ctx.fillRect(x + 46, y + 42, 12, 12);
    ctx.fillStyle = '#dff8ff';
    ctx.font = '700 10px Segoe UI';
    ctx.fillText('SCHOOL', x + 10, y + 18);
}

function drawHospitalZone(ctx, x, y) {
    ctx.fillStyle = '#dce7f3';
    roundRect(ctx, x, y + 16, 72, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#d7263d';
    ctx.fillRect(x + 30, y + 28, 12, 34);
    ctx.fillRect(x + 19, y + 39, 34, 12);
    ctx.fillStyle = '#93d5ff';
    ctx.fillRect(x + 10, y + 34, 8, 12);
    ctx.fillRect(x + 54, y + 34, 8, 12);
    ctx.fillStyle = '#dff8ff';
    ctx.font = '700 10px Segoe UI';
    ctx.fillText('HOSPITAL', x + 6, y + 12);
}

function getTowerNodes(world) {
    const offset = (world.laneDashOffset * 3.4) % 170;
    const nodes = [];
    for (let index = 0; index < 4; index += 1) {
        const y = ((index * 170 + offset) % (CANVAS_HEIGHT + 120)) - 40;
        nodes.push({ id: `L-${index + 1}`, x: ROAD_LEFT - 54, y });
        nodes.push({ id: `R-${index + 1}`, x: ROAD_RIGHT + 54, y: y + 30 });
    }
    return nodes;
}

function getNearestTower(nodes, x, y) {
    return nodes.reduce((nearest, tower) => {
        const distance = Math.hypot(tower.x - x, tower.y - y);
        if (!nearest || distance < nearest.distance) {
            return { ...tower, distance };
        }
        return nearest;
    }, null);
}

function drawRoadsideTower(ctx, x, y, pulse) {
    ctx.strokeStyle = '#9cefff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 42);
    ctx.lineTo(x, y - 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x - 12, y + 8);
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x + 12, y + 8);
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x - 14, y + 26);
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x + 14, y + 26);
    ctx.stroke();
    ctx.fillStyle = '#1f3e58';
    ctx.fillRect(x - 10, y + 42, 20, 14);
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.25 + pulse * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 28, 12 + pulse * 8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 28, 20 + pulse * 12, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
}

function drawRoadsideNetwork(ctx, towerNodes, world, nearestTower) {
    const pulse = (Math.sin(world.elapsed * 2.4) + 1) / 2;
    towerNodes.forEach((tower) => {
        drawRoadsideTower(ctx, tower.x, tower.y, pulse);
        if (nearestTower && nearestTower.id === tower.id) {
            ctx.fillStyle = '#8aff80';
            ctx.font = '700 11px Segoe UI';
            ctx.fillText('NEAREST', tower.x - 24, tower.y - 46);
        }
    });
}

function drawVehicleNetworkLink(ctx, player, nearestTower) {
    const playerX = player.x + player.width / 2;
    const playerY = player.y + player.height / 2;
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(playerX, playerY);
    ctx.lineTo(nearestTower.x, nearestTower.y - 12);
    ctx.stroke();
    ctx.setLineDash([]);
}

function drawCloudController(ctx, world, nearestTower) {
    const x = CANVAS_WIDTH - 258;
    const y = 26;
    const pulse = (Math.sin(world.elapsed * 2.1) + 1) / 2;
    const sameDirectionTraffic = world.trafficCars.filter((trafficCar) => trafficCar.direction === 'same').length;
    const oppositeTraffic = world.trafficCars.length - sameDirectionTraffic;
    const trafficState = sameDirectionTraffic >= 6 ? 'HIGH' : sameDirectionTraffic >= 3 ? 'MEDIUM' : 'LOW';
    const latency = nearestTower ? Math.max(8, Math.round(nearestTower.distance / 7)) : 0;

    ctx.fillStyle = 'rgba(8, 18, 28, 0.92)';
    roundRect(ctx, x, y, 222, 124, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.35)';
    ctx.stroke();

    ctx.fillStyle = '#dff8ff';
    ctx.font = '700 12px Segoe UI';
    ctx.fillText('SDN CLOUD CONTROL', x + 20, y + 24);

    ctx.fillStyle = '#6ad3ff';
    roundRect(ctx, x + 22, y + 34, 64, 24, 10);
    ctx.fill();
    roundRect(ctx, x + 38, y + 56, 32, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#041018';
    ctx.font = '700 11px Segoe UI';
    ctx.fillText('MONITOR', x + 28, y + 50);

    ctx.strokeStyle = `rgba(106, 211, 255, ${0.3 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 104, y + 46);
    ctx.lineTo(x + 184, y + 46);
    ctx.moveTo(x + 144, y + 22);
    ctx.lineTo(x + 144, y + 78);
    ctx.stroke();

    ctx.fillStyle = '#8aff80';
    ctx.beginPath();
    ctx.arc(x + 144, y + 46, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dff8ff';
    ctx.font = '600 11px Segoe UI';
    ctx.fillText(`Tower ${nearestTower?.id || '--'} linked`, x + 104, y + 32);
    ctx.fillText(`Latency ${latency} ms`, x + 104, y + 50);
    ctx.fillText(`Forward traffic ${sameDirectionTraffic}`, x + 104, y + 68);
    ctx.fillText(`Opposite traffic ${oppositeTraffic}`, x + 104, y + 86);
    ctx.fillText(`Cloud load ${trafficState}`, x + 104, y + 104);
}

function drawTrafficVehicle(ctx, trafficCar) {
    switch (trafficCar.kind) {
        case 'bus':
            drawBus(ctx, trafficCar);
            break;
        case 'motorcycle':
            drawMotorcycle(ctx, trafficCar);
            break;
        case 'bicycle':
            drawBicycle(ctx, trafficCar);
            break;
        default:
            drawCar(ctx, trafficCar.x, trafficCar.y, trafficCar.width, trafficCar.height, trafficCar.color, trafficCar.accent);
            break;
    }
}

function drawBus(ctx, trafficCar) {
    ctx.fillStyle = trafficCar.color;
    roundRect(ctx, trafficCar.x, trafficCar.y, trafficCar.width, trafficCar.height, 10);
    ctx.fill();
    ctx.fillStyle = '#dff8ff';
    for (let row = 0; row < 4; row += 1) {
        ctx.fillRect(trafficCar.x + 6, trafficCar.y + 14 + row * 18, trafficCar.width - 12, 10);
    }
    ctx.fillStyle = '#111827';
    ctx.fillRect(trafficCar.x + 10, trafficCar.y + trafficCar.height - 18, trafficCar.width - 20, 8);
}

function drawMotorcycle(ctx, trafficCar) {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(trafficCar.x + 6, trafficCar.y + trafficCar.height - 8, 6, 0, Math.PI * 2);
    ctx.arc(trafficCar.x + trafficCar.width - 6, trafficCar.y + trafficCar.height - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trafficCar.color;
    ctx.fillRect(trafficCar.x + 5, trafficCar.y + 18, trafficCar.width - 10, 18);
    ctx.fillRect(trafficCar.x + 8, trafficCar.y + 10, trafficCar.width - 16, 10);
    ctx.fillStyle = '#dff8ff';
    ctx.fillRect(trafficCar.x + 7, trafficCar.y + 14, trafficCar.width - 14, 4);
}

function drawBicycle(ctx, trafficCar) {
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(trafficCar.x + 5, trafficCar.y + trafficCar.height - 8, 5, 0, Math.PI * 2);
    ctx.arc(trafficCar.x + trafficCar.width - 5, trafficCar.y + trafficCar.height - 8, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(trafficCar.x + 5, trafficCar.y + trafficCar.height - 8);
    ctx.lineTo(trafficCar.x + 9, trafficCar.y + 24);
    ctx.lineTo(trafficCar.x + trafficCar.width - 5, trafficCar.y + trafficCar.height - 8);
    ctx.moveTo(trafficCar.x + 9, trafficCar.y + 24);
    ctx.lineTo(trafficCar.x + trafficCar.width - 9, trafficCar.y + 24);
    ctx.stroke();
    ctx.fillStyle = trafficCar.color;
    ctx.fillRect(trafficCar.x + 7, trafficCar.y + 14, trafficCar.width - 14, 5);
}

function drawCar(ctx, x, y, width, height, bodyColor, glassColor) {
    ctx.save();
    ctx.fillStyle = bodyColor;
    roundRect(ctx, x, y, width, height, 16);
    ctx.fill();
    ctx.fillStyle = glassColor;
    roundRect(ctx, x + 10, y + 14, width - 20, height - 40, 10);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(x + 8, y + height - 28, width - 16, 10);
    ctx.fillRect(x + 8, y + 8, width - 16, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + 7, y + 10, 8, 10);
    ctx.fillRect(x + width - 15, y + 10, 8, 10);
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(x + 9, y + height - 20, 8, 8);
    ctx.fillRect(x + width - 17, y + height - 20, 8, 8);
    ctx.restore();
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

const styles = {
    page: { minHeight: 'calc(100vh - 200px)', padding: '28px 20px 40px', background: 'radial-gradient(circle at top, rgba(0, 212, 255, 0.08), transparent 32%), linear-gradient(180deg, #06090f 0%, #0b1117 100%)' },
    hero: { maxWidth: '1520px', margin: '0 auto 24px', display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'flex-end', justifyContent: 'space-between' },
    kicker: { color: '#8cdfff', textTransform: 'uppercase', letterSpacing: '0.16em', fontSize: '12px', marginBottom: '10px' },
    title: { fontSize: '42px', lineHeight: 1.05, color: '#f6fbff', marginBottom: '12px' },
    subtitle: { maxWidth: '760px', color: '#9ab3c5', fontSize: '17px', lineHeight: 1.7 },
    heroBadge: { minWidth: '240px', padding: '18px 20px', borderRadius: '18px', background: 'rgba(10, 18, 25, 0.92)', border: '1px solid rgba(0, 212, 255, 0.25)' },
    heroBadgeLabel: { display: 'block', color: '#6f8697', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: '8px' },
    heroBadgeValue: { color: '#8aff80', fontSize: '18px', fontWeight: 700 },
    recoveryBadge: { display: 'inline-block', marginTop: '10px', padding: '6px 10px', borderRadius: '999px', background: 'rgba(122, 223, 109, 0.2)', color: '#8cff9d', border: '1px solid rgba(122, 223, 109, 0.55)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' },
    layout: { maxWidth: '1520px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '22px', alignItems: 'flex-start' },
    simPanel: { flex: '1 1 980px', display: 'flex', flexDirection: 'column', gap: '18px' },
    canvasShell: { position: 'relative', borderRadius: '24px', padding: '18px', background: 'linear-gradient(180deg, rgba(11, 17, 24, 0.95) 0%, rgba(6, 9, 14, 0.95) 100%)', border: '1px solid rgba(0, 212, 255, 0.22)' },
    canvas: { width: '100%', display: 'block', borderRadius: '18px', border: '1px solid rgba(255,255,255,0.06)', backgroundColor: '#081018' },
    instructionPopup: { position: 'absolute', top: 160, left: 34, maxWidth: '320px', padding: '16px 18px', borderRadius: '18px', background: 'rgba(5, 12, 18, 0.9)', border: '1px solid rgba(0, 212, 255, 0.35)', boxShadow: '0 16px 32px rgba(0, 0, 0, 0.28)' },
    instructionTag: { color: '#8cdfff', textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: '11px', marginBottom: '8px' },
    instructionTitle: { color: '#f4fbff', fontSize: '22px', marginBottom: '8px' },
    instructionText: { color: '#b2c8d8', lineHeight: 1.55, fontSize: '14px' },
    overlay: { position: 'absolute', inset: 18, borderRadius: '18px', background: 'rgba(4, 7, 12, 0.76)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', gap: '12px' },
    overlayTitle: { fontSize: '30px', color: '#f4fbff' },
    overlayText: { maxWidth: '540px', color: '#9cb7cb', lineHeight: 1.7 },
    overlayButton: { marginTop: '8px', padding: '12px 18px', borderRadius: '999px', border: 'none', backgroundColor: '#00d4ff', color: '#041018', fontWeight: 700, cursor: 'pointer' },
    controlsRow: { display: 'flex', flexWrap: 'wrap', gap: '18px' },
    controlCard: { flex: '1 1 320px', padding: '18px 20px', borderRadius: '18px', background: 'rgba(14, 22, 30, 0.9)', border: '1px solid rgba(0, 212, 255, 0.18)' },
    controlLabel: { color: '#6f8598', textTransform: 'uppercase', letterSpacing: '0.15em', fontSize: '11px', marginBottom: '10px' },
    controlValue: { color: '#f3fbff', fontSize: '22px', marginBottom: '8px' },
    controlHint: { color: '#90abbd', lineHeight: 1.6, fontSize: '14px' },
    hudGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px' },
    hudCard: { padding: '16px 18px', borderRadius: '18px', background: 'rgba(12, 19, 27, 0.9)', border: '1px solid rgba(255,255,255,0.06)' },
    hudLabel: { color: '#72889b', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: '8px' },
    hudValue: { fontSize: '26px', fontWeight: 700 },
    sidebar: { flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: '18px' },
    sidebarCard: { padding: '20px', borderRadius: '22px', background: 'rgba(12, 19, 27, 0.92)', border: '1px solid rgba(0, 212, 255, 0.16)' },
    sidebarTitle: { color: '#f6fbff', fontSize: '22px', marginBottom: '12px' },
    sidebarHeadline: { color: '#00d4ff', fontSize: '24px', marginBottom: '10px' },
    sidebarText: { color: '#98b1c1', lineHeight: 1.7, fontSize: '14px' },
    legendList: { display: 'flex', flexDirection: 'column', gap: '12px' },
    legendRow: { display: 'flex', alignItems: 'center', gap: '12px' },
    legendKey: { minWidth: '110px', padding: '8px 10px', borderRadius: '12px', backgroundColor: 'rgba(0, 212, 255, 0.12)', color: '#bff2ff', fontWeight: 700, textAlign: 'center', fontSize: '12px' },
    legendText: { color: '#d9e6ef', fontSize: '14px' },
    recoveryPill: { display: 'inline-block', marginRight: '8px', padding: '3px 8px', borderRadius: '999px', background: 'rgba(122, 223, 109, 0.18)', color: '#93ffaa', border: '1px solid rgba(122, 223, 109, 0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.03em' },
    logList: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '280px', overflowY: 'auto' },
    logItem: { padding: '12px 14px', borderRadius: '14px', border: '1px solid #00d4ff', backgroundColor: 'rgba(6, 11, 16, 0.82)', color: '#dce8f0', fontSize: '13px', lineHeight: 1.6 },
    buttonStack: { display: 'flex', flexDirection: 'column', gap: '12px' },
    primaryButton: { padding: '12px 16px', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #00d4ff 0%, #62f2ff 100%)', color: '#051018', fontWeight: 700, cursor: 'pointer' },
    secondaryButton: { padding: '12px 16px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.02)', color: '#f2f8fc', fontWeight: 700, cursor: 'pointer' },
};

export default GamePage;
