// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddClientVideoCommentInput {
  id: string;
  timeSeconds: number;
  text: string;
  kind: "edit" | "subtitle";
}
export interface AddClientVideoCommentOutput {
  id: string;
  number: number;
  timeSeconds: number;
  text: string;
  kind: "edit" | "subtitle" | "__unknown__" | null;
  resolved: boolean;
  createdAt: string;
}
export function addClientVideoComment(input: AddClientVideoCommentInput): Promise<AddClientVideoCommentOutput> {
  const { id, ...rest } = input;
  return api.post<AddClientVideoCommentOutput>(`/api/public/client-videos/${encodeURIComponent(String(id))}/comments`, rest).then((data) => _knownEnums(data, {"props":{"kind":{"anyOf":{"string":{"enum":["edit","subtitle"]}}}}}) as AddClientVideoCommentOutput);
}

export interface DecideClientVideoInput {
  id: string;
  action: "approve" | "feedback";
}
export interface DecideClientVideoOutput {
  id: string;
  state: "review" | "waiting" | "approved" | "__unknown__" | null;
}
export function decideClientVideo(input: DecideClientVideoInput): Promise<DecideClientVideoOutput> {
  const { id, ...rest } = input;
  return api.post<DecideClientVideoOutput>(`/api/public/client-videos/${encodeURIComponent(String(id))}/decision`, rest).then((data) => _knownEnums(data, {"props":{"state":{"anyOf":{"string":{"enum":["review","waiting","approved"]}}}}}) as DecideClientVideoOutput);
}

export interface GetAppLinksOutput {
  privacyUrl: string;
}
export function getAppLinks(): Promise<GetAppLinksOutput> {
  return api.get<GetAppLinksOutput>(`/api/public/links`);
}

export interface GetClientChatInput {
  peek?: boolean;
}
export interface GetClientChatOutput {
  messages: {
    id: string;
    fromHibe: boolean;
    senderName: string;
    mine: boolean;
    text: string;
    createdAt: string;
  }[];
  unread: number;
}
export function getClientChat(input: GetClientChatInput = {}): Promise<GetClientChatOutput> {
  return api.get<GetClientChatOutput>(`/api/public/client-chat` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetClientResultsInput {
  period?: "7d" | "30d" | "90d" | "12m";
}
export interface GetClientResultsOutput {
  state: "ready" | "locked" | "empty" | "__unknown__";
  period: "7d" | "30d" | "90d" | "12m" | "__unknown__";
  rangeLabel: string;
  totals: {
    followers: number | null;
    followersGrowth: number | null;
    views: number;
    viewsChange: number | null;
    interactions: number;
    interactionsChange: number | null;
    posts: number;
    postsChange: number | null;
  };
  series: {
    label: string;
    tick: string;
    views: number | null;
  }[];
  networks: {
    network: string;
    label: string;
    followers: number | null;
    views: number;
  }[];
  topVideos: {
    id: string;
    title: string;
    label: string;
    views: number;
    url: string | null;
  }[];
}
export function getClientResults(input: GetClientResultsInput = {}): Promise<GetClientResultsOutput> {
  return api.get<GetClientResultsOutput>(`/api/public/client-results` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"state":{"enum":["ready","locked","empty"]},"period":{"enum":["7d","30d","90d","12m"]}}}) as GetClientResultsOutput);
}

export interface GetClientVideoInput {
  id: string;
}
export interface GetClientVideoOutput {
  id: string;
  title: string;
  state: "review" | "waiting" | "approved" | "__unknown__";
  changedAt: string;
  playUrl: string | null;
  comments: {
    id: string;
    number: number;
    timeSeconds: number;
    text: string;
    kind: "edit" | "subtitle" | "__unknown__" | null;
    resolved: boolean;
    createdAt: string;
  }[];
  earlierComments: {
    id: string;
    number: number;
    timeSeconds: number;
    text: string;
    kind: "edit" | "subtitle" | "__unknown__" | null;
    resolved: boolean;
    createdAt: string;
  }[];
}
export function getClientVideo(input: GetClientVideoInput): Promise<GetClientVideoOutput> {
  const { id, ...rest } = input;
  return api.get<GetClientVideoOutput>(`/api/public/client-videos/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"state":{"enum":["review","waiting","approved"]},"comments":{"items":{"props":{"kind":{"anyOf":{"string":{"enum":["edit","subtitle"]}}}}}},"earlierComments":{"items":{"props":{"kind":{"anyOf":{"string":{"enum":["edit","subtitle"]}}}}}}}}) as GetClientVideoOutput);
}

export interface GetMeOutput {
  id: string;
  email: string;
  firstName: string;
  role: "admin" | "client" | "none" | "__unknown__";
  clientName: string | null;
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`).then((data) => _knownEnums(data, {"props":{"role":{"enum":["admin","client","none"]}}}) as GetMeOutput);
}

export interface ListClientVideosOutput {
  videos: {
    id: string;
    title: string;
    state: "review" | "waiting" | "approved" | "__unknown__";
    changedAt: string;
  }[];
}
export function listClientVideos(): Promise<ListClientVideosOutput> {
  return api.get<ListClientVideosOutput>(`/api/public/client-videos`).then((data) => _knownEnums(data, {"props":{"videos":{"items":{"props":{"state":{"enum":["review","waiting","approved"]}}}}}}) as ListClientVideosOutput);
}

export interface RegisterPushDeviceInput {
  platform: "ios" | "android";
  token: string;
  bundleId: string;
}
export interface RegisterPushDeviceOutput {
  ok: boolean;
}
export function registerPushDevice(input: RegisterPushDeviceInput): Promise<RegisterPushDeviceOutput> {
  return api.post<RegisterPushDeviceOutput>(`/api/public/push-devices`, input);
}

export interface SendClientChatMessageInput {
  text: string;
}
export interface SendClientChatMessageOutput {
  id: string;
  fromHibe: boolean;
  senderName: string;
  mine: boolean;
  text: string;
  createdAt: string;
}
export function sendClientChatMessage(input: SendClientChatMessageInput): Promise<SendClientChatMessageOutput> {
  return api.post<SendClientChatMessageOutput>(`/api/public/client-chat`, input);
}

export interface UnregisterPushDeviceInput {
  token: string;
}
export interface UnregisterPushDeviceOutput {
  ok: boolean;
}
export function unregisterPushDevice(input: UnregisterPushDeviceInput): Promise<UnregisterPushDeviceOutput> {
  return api.delete<UnregisterPushDeviceOutput>(`/api/public/push-devices` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}
