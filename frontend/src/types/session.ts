export type ChatEvent = {
  type: string;
  timestamp: string;
  payload: Record<string, unknown>;
};

export type DmSettings = {
  tone: "grim" | "humorous" | "cinematic";
  verbosity: "short" | "medium" | "long";
  strictness: "loose" | "balanced" | "strict";
  settingSeed: string;
};

export type ArrowQteEventPayload = {
  event_id: string;
  mini_game_type: "qte_arrows";
  prompt: string;
  sequence: string[];
  timeout_ms: number;
  stakes: string;
  difficulty: string;
};

export type RuneTraceEventPayload = {
  event_id: string;
  mini_game_type: "rune_trace";
  spell_id: string;
  spell_name: string;
  rune_id: string;
  prompt: string;
  flash_ms: number;
  time_limit_ms: number;
  difficulty: string;
  canvas_size: number;
  scoring: {
    accuracy_weight: number;
    completion_weight: number;
    speed_weight: number;
    match_threshold?: number;
  };
  effect_preview?: {
    base_damage?: string;
    critical_fail_backlash?: string;
  };
};

export type InteractiveEventPayload = ArrowQteEventPayload | RuneTraceEventPayload;

export const defaultSettings: DmSettings = {
  tone: "cinematic",
  verbosity: "medium",
  strictness: "balanced",
  settingSeed: "classic fantasy tavern",
};
