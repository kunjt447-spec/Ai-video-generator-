export type StudioToolId =
  | 'text-to-video'
  | 'image-to-video'
  | 'text-to-image'
  | 'image-to-image'
  | 'ai-cartoon-video'
  | 'ai-movie-maker'
  | 'ai-avatar-video'
  | 'ai-music-video'
  | 'ai-story-video'
  | 'ai-devotional-video'
  | 'ai-realistic-video'
  | 'ai-animation-studio';

export interface StudioTool {
  id: StudioToolId;
  name: string;
  shortDesc: string;
  category: 'Core' | 'Cinema' | 'Creative' | 'Devotional';
  mode: 'video' | 'image';
  creditCost: number;
  requiresImage?: boolean;
  supportsMusic?: boolean;
  accentFrom: string;
  accentTo: string;
  image?: string;
  defaultPrompt: string;
  defaultStyle: string;
  defaultCamera: string;
}

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_studio_stage_1798650356090.jpg';

export const STUDIO_TOOLS: StudioTool[] = [
  {
    id: 'text-to-video',
    name: 'Text to Video',
    shortDesc: 'Turn natural descriptions into cinematic motion shots.',
    category: 'Core',
    mode: 'video',
    creditCost: 5,
    accentFrom: '#7c3aed',
    accentTo: '#2563eb',
    image: HERO_BANNER_IMAGE,
    defaultPrompt: 'Slow aerial glide over a neon-lit rain-soaked mountain highway at twilight, crisp reflections on wet asphalt, subtle fog drifting through pine trees.',
    defaultStyle: 'Cinematic',
    defaultCamera: 'Aerial Drone',
  },
  {
    id: 'image-to-video',
    name: 'Image to Video',
    shortDesc: 'Animate still photos with natural depth and camera motion.',
    category: 'Core',
    mode: 'video',
    creditCost: 5,
    requiresImage: true,
    accentFrom: '#4f46e5',
    accentTo: '#0ea5e9',
    defaultPrompt: 'Gentle parallax camera push forward, natural breathing motion, warm light flickering softly across the environment.',
    defaultStyle: 'Realistic',
    defaultCamera: 'Slow Dolly In',
  },
  {
    id: 'text-to-image',
    name: 'Text to Image',
    shortDesc: 'Render crisp stills and storyboard frames from prompts.',
    category: 'Core',
    mode: 'image',
    creditCost: 2,
    accentFrom: '#6d28d9',
    accentTo: '#38bdf8',
    defaultPrompt: 'Wide establishing still of an ancient glass library suspended above misty violet clouds at golden hour, architectural depth, 35mm lens.',
    defaultStyle: 'Cinematic',
    defaultCamera: 'Static Locked',
  },
  {
    id: 'image-to-image',
    name: 'Image to Image',
    shortDesc: 'Restyle, relight, or transform uploaded reference images.',
    category: 'Core',
    mode: 'image',
    creditCost: 2,
    requiresImage: true,
    accentFrom: '#8b5cf6',
    accentTo: '#2563eb',
    defaultPrompt: 'Re-imagine this scene as a dramatic dusk cinema frame with cool blue rim lighting and rich atmospheric haze.',
    defaultStyle: 'Photorealistic',
    defaultCamera: 'Static Locked',
  },
  {
    id: 'ai-cartoon-video',
    name: 'AI Cartoon Video',
    shortDesc: 'Produce stylized 3D animated character adventures.',
    category: 'Creative',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#7e22ce',
    accentTo: '#3b82f6',
    image: '/src/assets/images/tool_cartoon_3d_1798650356669.jpg',
    defaultPrompt: 'Charming 3D animated young explorer holding a glowing lantern while walking across a mossy bridge surrounded by gentle blue fireflies.',
    defaultStyle: '3D Cartoon',
    defaultCamera: 'Tracking Follow',
  },
  {
    id: 'ai-movie-maker',
    name: 'AI Movie Maker',
    shortDesc: 'Break full stories into multi-scene cinematic sequences.',
    category: 'Cinema',
    mode: 'video',
    creditCost: 8,
    accentFrom: '#312e81',
    accentTo: '#7c3aed',
    defaultPrompt: 'A lone lighthouse keeper discovers a glowing message bottle floating against a storm-lit indigo sea, dramatic anamorphic lighting.',
    defaultStyle: 'Cinematic',
    defaultCamera: 'Crane Sweep',
  },
  {
    id: 'ai-avatar-video',
    name: 'AI Avatar Video',
    shortDesc: 'Direct talking presenter scenes with matched narration.',
    category: 'Cinema',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#4338ca',
    accentTo: '#38bdf8',
    image: '/src/assets/images/tool_avatar_director_1798650357935.jpg',
    defaultPrompt: 'Poised presenter speaking directly to camera inside a sleek dark broadcast studio with soft indigo and cobalt rim lights.',
    defaultStyle: 'Realistic',
    defaultCamera: 'Static Locked',
  },
  {
    id: 'ai-music-video',
    name: 'AI Music Video',
    shortDesc: 'Pair mood visuals with generated soundtracks and beats.',
    category: 'Creative',
    mode: 'video',
    creditCost: 7,
    supportsMusic: true,
    accentFrom: '#5b21b6',
    accentTo: '#0284c7',
    defaultPrompt: 'Silhouette of a violinist performing beneath shifting aurora reflections on a calm obsidian mirror lake at night.',
    defaultStyle: 'Surreal',
    defaultCamera: 'Slow Orbit',
  },
  {
    id: 'ai-story-video',
    name: 'AI Story Video',
    shortDesc: 'Transform written scripts into narrated visual chapters.',
    category: 'Cinema',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#6366f1',
    accentTo: '#1d4ed8',
    defaultPrompt: 'An elderly potter shapes a luminous clay bowl beside a rain-streaked courtyard window as warm lanterns glow softly outside.',
    defaultStyle: 'Painterly',
    defaultCamera: 'Slow Dolly In',
  },
  {
    id: 'ai-devotional-video',
    name: 'AI Devotional Video',
    shortDesc: 'Create serene Mahadev, Ganesh, Maa Kali, and temple films.',
    category: 'Devotional',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#581c87',
    accentTo: '#2563eb',
    image: '/src/assets/images/tool_devotional_mahadev_1798650356290.jpg',
    defaultPrompt: 'Majestic snow-capped Himalayan shrine of Mahadev beneath a serene indigo twilight sky with a delicate crescent moon, golden diyas glowing softly in mountain mist.',
    defaultStyle: 'Devotional Epic',
    defaultCamera: 'Slow Tilt Up',
  },
  {
    id: 'ai-realistic-video',
    name: 'AI Realistic Video',
    shortDesc: 'Photorealistic 35mm footage with authentic optics.',
    category: 'Cinema',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#1e3a8a',
    accentTo: '#6d28d9',
    image: '/src/assets/images/tool_scifi_realistic_1798650356487.jpg',
    defaultPrompt: 'Inside a curved glass orbital observatory looking down at Earth horizon at sunrise, realistic metal grain, soft lens flare, shallow depth of field.',
    defaultStyle: 'Photorealistic',
    defaultCamera: 'Slow Pan Right',
  },
  {
    id: 'ai-animation-studio',
    name: 'AI Animation Studio',
    shortDesc: 'Build stylized anime, motion-graphics, and 2D/3D shots.',
    category: 'Creative',
    mode: 'video',
    creditCost: 6,
    accentFrom: '#7c3aed',
    accentTo: '#06b6d4',
    defaultPrompt: 'Fluid hand-painted anime sky train gliding across clouds glowing violet and cobalt at dusk, gentle wind trails and drifting petals.',
    defaultStyle: 'Anime Film',
    defaultCamera: 'Tracking Follow',
  },
];

export const DEVOTIONAL_PRESETS = [
  {
    label: 'Mahadev (Kailash)',
    prompt: 'Majestic snow-capped Mount Kailash beneath a deep indigo twilight sky, radiant crescent moon, gentle sacred mist swirling around golden temple diyas.',
  },
  {
    label: 'Shri Ganesh',
    prompt: 'Reverent warm golden temple hall adorned with marigold garlands and glowing brass lamps, serene statue of Shri Ganesh lit by soft divine sunrise rays.',
  },
  {
    label: 'Maa Kali',
    prompt: 'Atmospheric twilight temple courtyard beside a quiet sacred river, glowing crimson and indigo sky reflecting on water, golden oil lamps drifting peacefully.',
  },
  {
    label: 'Shri Krishna',
    prompt: 'Moonlit Vrindavan forest grove with soft cobalt mist, delicate peacock feather drifting over rippling yamuna water illuminated by warm lanterns.',
  },
];

export const CAMERA_MOVEMENTS = [
  'Slow Dolly In',
  'Slow Dolly Out',
  'Aerial Drone',
  'Slow Pan Right',
  'Slow Tilt Up',
  'Tracking Follow',
  'Slow Orbit',
  'Crane Sweep',
  'Static Locked',
];

export const ANIMATION_STYLES = [
  'Cinematic',
  'Photorealistic',
  '3D Cartoon',
  'Anime Film',
  'Devotional Epic',
  'Painterly',
  'Surreal',
  'Documentary 35mm',
];

export const VOICE_PRESETS = [
  {id: 'Kore', label: 'Kore — Warm Female', gender: 'Female', role: 'Narrator & Presenter'},
  {id: 'Zephyr', label: 'Zephyr — Bright Female', gender: 'Female', role: 'Story & Cartoon'},
  {id: 'Puck', label: 'Puck — Lively Cartoon / Youth', gender: 'Neutral', role: 'Cartoon & Comedy'},
  {id: 'Charon', label: 'Charon — Deep Male', gender: 'Male', role: 'Movie Trailer & Epic'},
  {id: 'Fenrir', label: 'Fenrir — Calm Male', gender: 'Male', role: 'Devotional & Documentary'},
] as const;

export const PLANS = [
  {
    id: 'free',
    name: 'Free Starter',
    audience: 'For trying ideas & scripts',
    priceMonthly: '$0',
    dailyCredits: 20,
    monthlyCredits: 100,
    maxQuality: '720p',
    maxDuration: '15s native / stitch 60s',
    features: [
      '20 daily credits (auto-refresh)',
      'Prompt Enhancement & Storyboards',
      'Hindi & English AI Voice Generator',
      'Full browser Video Editing Studio',
      'Cloud project library (Firebase)',
    ],
  },
  {
    id: 'creator',
    name: 'Creator Pro',
    audience: 'For daily YouTube & Reels creators',
    priceMonthly: '$19',
    dailyCredits: 80,
    monthlyCredits: 1200,
    maxQuality: '1080p',
    maxDuration: '15s native / stitch 60s',
    features: [
      '80 daily credits + 1,200 monthly pool',
      'Priority Omni Flash video renders',
      'High-res 2K/4K image stills',
      'Expressive multi-style TTS narration',
      'Zero studio watermark exports',
    ],
    featured: true,
  },
  {
    id: 'studio',
    name: 'Studio Max',
    audience: 'For agencies & filmmakers',
    priceMonthly: '$49',
    dailyCredits: 250,
    monthlyCredits: 4000,
    maxQuality: '4k',
    maxDuration: '15s native / unlimited stitch',
    features: [
      '250 daily credits + 4,000 monthly pool',
      '4K cinematic export presets',
      'Lyria full-length music tracks',
      'Dedicated team workspace roadmap',
      'Priority support & APK builds',
    ],
  },
] as const;
