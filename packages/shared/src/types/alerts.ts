export type ConditionType =
  | "price_above"
  | "price_below"
  | "price_change_pct"
  | "sentiment_shift"
  | "volume_spike"
  | "news_mentions"
  | "market_status"
  | "correlation_break";

export type ConditionOperator = "gt" | "lt" | "gte" | "lte" | "eq";

export interface AlertCondition {
  type: ConditionType;
  symbol?: string;
  value?: number;
  operator?: ConditionOperator;
  period?: string;
  direction?: "bullish" | "bearish";
  multiplier?: number;
  count?: number;
  marketCode?: string;
  symbolA?: string;
  symbolB?: string;
  threshold?: number;
}

export interface AlertConditionGroup {
  operator: "AND" | "OR";
  rules: AlertCondition[];
}

export type NotificationChannel = "in_app" | "push" | "email" | "telegram" | "discord";

export interface AlertRule {
  id: string;
  userId: string;
  name: string;
  conditions: AlertConditionGroup;
  channels: NotificationChannel[];
  cooldownMinutes: number;
  isActive: boolean;
  expiresAt: string | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface AlertTrigger {
  id: string;
  ruleId: string;
  triggeredAt: string;
  triggerData: Record<string, unknown>;
  notificationStatus: Record<NotificationChannel, "sent" | "failed" | "skipped">;
}
