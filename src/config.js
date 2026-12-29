export const APP_KEY = "pk_bz0rKSiNHFbEytc6";

export const MODELS = {
  "openai/gpt-6-luna": {
    label: "gpt-6-luna",
    inputPerMillion: 0.075,
    outputPerMillion: 0.375,
  },
  "tencent/hy4-flash": {
    label: "hy4-flash",
    inputPerMillion: 0.07,
    outputPerMillion: 0.281,
  },
  "deepseek/deepseek-v4.1-flash-1017": {
    label: "deepseek-v4.1-flash",
    inputPerMillion: 0.225,
    outputPerMillion: 0.9,
  },
};

export const DEFAULT_MODEL = "openai/gpt-6-luna";

export const PRESET_TOPICS = [
  "How to tie a bowline knot",
  "How offside works in soccer",
  "Why ice floats on water",
  "How to play rock-paper-scissors strategy",
  "How to fold a paper crane",
  "A slang word or idiom from your hometown",
];
