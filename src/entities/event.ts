export interface BaseEvent {
  id: string;
  timestamp: number;
  type: string;
}
export interface EventMetadata {
  source?: string;
  version?: string;
}
