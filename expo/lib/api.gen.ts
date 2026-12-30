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

export interface AddClientMomentCommentInput {
  id: string;
  text: string;
}
export interface AddClientMomentCommentOutput {
  comment: {
    id: string;
    author: string;
    mine: boolean;
    text: string;
    createdAt: string;
  };
}
export function addClientMomentComment(input: AddClientMomentCommentInput): Promise<AddClientMomentCommentOutput> {
  const { id, ...rest } = input;
  return api.post<AddClientMomentCommentOutput>(`/api/public/client-moments/${encodeURIComponent(String(id))}/comments`, rest);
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

export interface AddTeamVideoCommentInput {
  id: string;
  text: string;
  timeSeconds: number;
}
export interface AddTeamVideoCommentOutput {
  comment: {
    id: string;
    number: number;
    timeSeconds: number;
    text: string;
    internal: boolean;
    resolved: boolean;
    author: string;
    earlier: boolean;
    createdAt: string;
  };
  moved: boolean;
}
export function addTeamVideoComment(input: AddTeamVideoCommentInput): Promise<AddTeamVideoCommentOutput> {
  const { id, ...rest } = input;
  return api.post<AddTeamVideoCommentOutput>(`/api/public/team-videos/${encodeURIComponent(String(id))}/comments`, rest);
}

export interface ApproveClientVideosInput {
  /**
   * @minItems 1
   * @maxItems 50
   */
  ids: string[];
}
export interface ApproveClientVideosOutput {
  approved: string[];
  failed: string[];
}
export function approveClientVideos(input: ApproveClientVideosInput): Promise<ApproveClientVideosOutput> {
  return api.post<ApproveClientVideosOutput>(`/api/public/client-videos/approve`, input);
}

export interface ApproveTeamVideoInput {
  id: string;
  from: string;
}
export interface ApproveTeamVideoOutput {
  step: string;
  stepLabel: string;
}
export function approveTeamVideo(input: ApproveTeamVideoInput): Promise<ApproveTeamVideoOutput> {
  const { id, ...rest } = input;
  return api.post<ApproveTeamVideoOutput>(`/api/public/team-videos/${encodeURIComponent(String(id))}/approve`, rest);
}

export interface CancelAccountDeletionOutput {
  deletionRequestedAt: string | null;
}
export function cancelAccountDeletion(): Promise<CancelAccountDeletionOutput> {
  return api.delete<CancelAccountDeletionOutput>(`/api/public/client-account/deletion`);
}

export interface CreateTeamEditInput {
  clientId: string;
  title: string;
  editorId?: string;
  deadline?: string;
}
export interface CreateTeamEditOutput {
  id: string;
  title: string;
  clientId: string;
  client: string;
  editorId: string | null;
  editor: string | null;
  status: string;
  statusLabel: string;
  deadline: string | null;
  late: boolean;
}
export function createTeamEdit(input: CreateTeamEditInput): Promise<CreateTeamEditOutput> {
  return api.post<CreateTeamEditOutput>(`/api/public/team-edits`, input);
}

export interface CreateTeamEventInput {
  kind: "meeting" | "vacation";
  title: string;
  date: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
}
export interface CreateTeamEventOutput {
  id: string;
}
export function createTeamEvent(input: CreateTeamEventInput): Promise<CreateTeamEventOutput> {
  return api.post<CreateTeamEventOutput>(`/api/public/team-events`, input);
}

export interface CreateTeamMomentInput {
  clientId: string;
  title: string;
  date: string;
  time?: string;
  location?: string;
  option?: boolean;
}
export interface CreateTeamMomentOutput {
  id: string;
  title: string;
  client: string;
  date: string | null;
  day: string;
  time: string | null;
  location: string | null;
  status: string;
}
export function createTeamMoment(input: CreateTeamMomentInput): Promise<CreateTeamMomentOutput> {
  return api.post<CreateTeamMomentOutput>(`/api/public/team-moments`, input);
}

export interface CreateTeamTaskInput {
  title: string;
  today?: boolean;
  dueDate?: string;
  clientId?: string;
  assigneeId?: string;
}
export interface CreateTeamTaskOutput {
  id: string;
  title: string;
  notes: string | null;
  client: string | null;
  due: string | null;
  overdue: boolean;
  done: boolean;
}
export function createTeamTask(input: CreateTeamTaskInput): Promise<CreateTeamTaskOutput> {
  return api.post<CreateTeamTaskOutput>(`/api/public/team-tasks`, input);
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

export interface FinishTeamUploadInput {
  versionId: string;
  /**
   * @maxItems 10000
   */
  parts?: {
    number: number;
    etag: string;
  }[];
}
export interface FinishTeamUploadOutput {
  ok: boolean;
}
export function finishTeamUpload(input: FinishTeamUploadInput): Promise<FinishTeamUploadOutput> {
  return api.post<FinishTeamUploadOutput>(`/api/public/team-upload/finish`, input);
}

export interface GetAppLinksOutput {
  privacyUrl: string;
  supportEmail?: string | null;
  supportPhone?: string | null;
  requestsUrl?: string;
  teamSettingsUrl?: string;
  clientSettingsUrl?: string;
}
export function getAppLinks(): Promise<GetAppLinksOutput> {
  return api.get<GetAppLinksOutput>(`/api/public/links`);
}

export interface GetClientAccountOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  notifyNewVideo: boolean;
}
export function getClientAccount(): Promise<GetClientAccountOutput> {
  return api.get<GetClientAccountOutput>(`/api/public/client-account`);
}

export interface GetClientChatInput {
  peek?: boolean;
}
export interface GetClientChatOutput {
  messages: {
    id: string;
    fromHibe: boolean;
    senderName: string;
    senderAvatar?: string | null;
    mine: boolean;
    text: string;
    attachment?: {
      name: string;
      type: string;
      size: number | null;
      url: string;
      image: boolean;
    } | null;
    createdAt: string;
  }[];
  unread: number;
  team?: {
    name: string;
    avatar: string | null;
  }[];
}
export function getClientChat(input: GetClientChatInput = {}): Promise<GetClientChatOutput> {
  return api.get<GetClientChatOutput>(`/api/public/client-chat` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetClientLibraryOutput {
  archive: {
    id: string;
    title: string;
    dateLabel: string;
  }[];
  posted: {
    id: string;
    title: string;
    views: number;
    dateLabel: string;
    thumb: string | null;
    posts: {
      label: string;
      url: string | null;
    }[];
  }[];
  postedTotal: number;
  files: {
    id: string;
    name: string;
    category: string;
    description: string | null;
    size: string;
    image: boolean;
  }[];
}
export function getClientLibrary(): Promise<GetClientLibraryOutput> {
  return api.get<GetClientLibraryOutput>(`/api/public/client-library`);
}

export interface GetClientLibraryFileLinkInput {
  id: string;
}
export interface GetClientLibraryFileLinkOutput {
  url: string;
  name: string;
}
export function getClientLibraryFileLink(input: GetClientLibraryFileLinkInput): Promise<GetClientLibraryFileLinkOutput> {
  const { id, ...rest } = input;
  return api.get<GetClientLibraryFileLinkOutput>(`/api/public/client-library/${encodeURIComponent(String(id))}/link` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetClientMedalsOutput {
  state: "ready" | "locked" | "empty" | "__unknown__";
  medals: {
    key: string;
    title: string;
    description: string;
    value: string;
    level: number;
    tier: string | null;
    reached: string;
    next: string;
    progress: number;
    almost: string | null;
    achieved: string | null;
  }[];
  week: {
    id: string;
    title: string;
    label: string;
    views: number;
    url: string | null;
    thumb: string | null;
  }[];
  hall: {
    id: string;
    title: string;
    label: string;
    views: number;
    url: string | null;
    thumb: string | null;
  }[];
}
export function getClientMedals(): Promise<GetClientMedalsOutput> {
  return api.get<GetClientMedalsOutput>(`/api/public/client-medals`).then((data) => _knownEnums(data, {"props":{"state":{"enum":["ready","locked","empty"]}}}) as GetClientMedalsOutput);
}

export interface GetClientPlanningOutput {
  state: "ready" | "locked" | "empty" | "__unknown__";
  days: {
    label: string;
    date?: string | null;
    posts: {
      id: string;
      time: string;
      networks: string[];
      text: string;
      image: string | null;
      video: string | null;
    }[];
  }[];
}
export function getClientPlanning(): Promise<GetClientPlanningOutput> {
  return api.get<GetClientPlanningOutput>(`/api/public/client-planning`).then((data) => _knownEnums(data, {"props":{"state":{"enum":["ready","locked","empty"]}}}) as GetClientPlanningOutput);
}

export interface GetClientResultsInput {
  period?: "7d" | "30d" | "90d" | "12m" | "month";
}
export interface GetClientResultsOutput {
  state: "ready" | "locked" | "empty" | "__unknown__";
  period: "7d" | "30d" | "90d" | "12m" | "month" | "__unknown__";
  rangeLabel: string;
  shareLabel?: string;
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
  month?: {
    label: string;
    views: number;
    change?: number | null;
  } | null;
  note?: {
    month: string;
    text: string;
    author: string;
  } | null;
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
    thumb?: string | null;
  }[];
}
export function getClientResults(input: GetClientResultsInput = {}): Promise<GetClientResultsOutput> {
  return api.get<GetClientResultsOutput>(`/api/public/client-results` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"state":{"enum":["ready","locked","empty"]},"period":{"enum":["7d","30d","90d","12m","month"]}}}) as GetClientResultsOutput);
}

export interface GetClientSettingsOutput {
  push: {
    newVideo: boolean;
    chat: boolean;
    moment: boolean;
    post: boolean;
    monthly: boolean;
    milestone: boolean;
  };
  deletionRequestedAt: string | null;
}
export function getClientSettings(): Promise<GetClientSettingsOutput> {
  return api.get<GetClientSettingsOutput>(`/api/public/client-settings`);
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

export interface GetClientVideoDownloadInput {
  id: string;
}
export interface GetClientVideoDownloadOutput {
  url: string;
  fileName: string;
}
export function getClientVideoDownload(input: GetClientVideoDownloadInput): Promise<GetClientVideoDownloadOutput> {
  const { id, ...rest } = input;
  return api.get<GetClientVideoDownloadOutput>(`/api/public/client-videos/${encodeURIComponent(String(id))}/download` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetClientVideoFrameInput {
  id: string;
}
export interface GetClientVideoFrameOutput {
  url: string | null;
}
export function getClientVideoFrame(input: GetClientVideoFrameInput): Promise<GetClientVideoFrameOutput> {
  const { id, ...rest } = input;
  return api.get<GetClientVideoFrameOutput>(`/api/public/client-videos/${encodeURIComponent(String(id))}/frame` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetClientWrappedOutput {
  state: "ready" | "locked" | "empty" | "closed" | "__unknown__";
  year: number | null;
  slides: {
    key: string;
    tone: "lime" | "dark" | "__unknown__";
    label: string;
    big: string;
    sub: string;
    title: string | null;
    thumb: string | null;
    rows: {
      label: string;
      value: string;
    }[];
  }[];
}
export function getClientWrapped(): Promise<GetClientWrappedOutput> {
  return api.get<GetClientWrappedOutput>(`/api/public/client-wrapped`).then((data) => _knownEnums(data, {"props":{"state":{"enum":["ready","locked","empty","closed"]},"slides":{"items":{"props":{"tone":{"enum":["lime","dark"]}}}}}}) as GetClientWrappedOutput);
}

export interface GetMeOutput {
  id: string;
  email: string;
  firstName: string;
  role: "admin" | "client" | "none" | "__unknown__";
  clientName: string | null;
  videoOnly: boolean;
  clientLogo?: string | null;
  wrappedYear: number | null;
  name?: string;
  jobTitle?: string;
  avatar?: string | null;
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`).then((data) => _knownEnums(data, {"props":{"role":{"enum":["admin","client","none"]}}}) as GetMeOutput);
}

export interface GetMyProfileOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
  avatar: string | null;
}
export function getMyProfile(): Promise<GetMyProfileOutput> {
  return api.get<GetMyProfileOutput>(`/api/public/account-profile`);
}

export interface GetTeamAgendaInput {
  week?: number;
}
export interface GetTeamAgendaOutput {
  label: string;
  days: {
    date: string;
    label: string;
    today: boolean;
    items: {
      id: string;
      kind: string;
      title: string;
      time: string | null;
      detail: string | null;
    }[];
  }[];
}
export function getTeamAgenda(input: GetTeamAgendaInput = {}): Promise<GetTeamAgendaOutput> {
  return api.get<GetTeamAgendaOutput>(`/api/public/team-agenda` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetTeamChatInput {
  clientId: string;
}
export interface GetTeamChatOutput {
  clientName: string;
  clientLogo?: string | null;
  messages: {
    id: string;
    fromHibe: boolean;
    senderName: string;
    senderAvatar?: string | null;
    mine: boolean;
    text: string;
    attachment?: {
      name: string;
      type: string;
      size: number | null;
      url: string;
      image: boolean;
    } | null;
    createdAt: string;
  }[];
}
export function getTeamChat(input: GetTeamChatInput): Promise<GetTeamChatOutput> {
  const { clientId, ...rest } = input;
  return api.get<GetTeamChatOutput>(`/api/public/team-chat/${encodeURIComponent(String(clientId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTeamClientInput {
  id: string;
}
export interface GetTeamClientOutput {
  id: string;
  name: string;
  logo: string | null;
  videoOnly: boolean;
  toReview: number;
  atClient: number;
  brief: string | null;
  nextMoment: string | null;
  videos: {
    id: string;
    title: string;
    step: string;
    waiting: string;
  }[];
}
export function getTeamClient(input: GetTeamClientInput): Promise<GetTeamClientOutput> {
  const { id, ...rest } = input;
  return api.get<GetTeamClientOutput>(`/api/public/team-clients/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTeamClientResultsInput {
  clientId: string;
  period?: "7d" | "30d" | "90d" | "12m" | "month";
}
export interface GetTeamClientResultsOutput {
  client: {
    id: string;
    name: string;
    logo: string | null;
    videoOnly: boolean;
    linked: boolean;
  };
  updatedAt: string | null;
  results: {
    state: "ready" | "locked" | "empty" | "__unknown__";
    period: "7d" | "30d" | "90d" | "12m" | "month" | "__unknown__";
    rangeLabel: string;
    shareLabel?: string;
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
    month?: {
      label: string;
      views: number;
      change?: number | null;
    } | null;
    note?: {
      month: string;
      text: string;
      author: string;
    } | null;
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
      thumb?: string | null;
    }[];
  };
  internalNote: {
    text: string;
    updatedAt: string;
    author: string;
  } | null;
}
export function getTeamClientResults(input: GetTeamClientResultsInput): Promise<GetTeamClientResultsOutput> {
  const { clientId, ...rest } = input;
  return api.get<GetTeamClientResultsOutput>(`/api/public/team-results/${encodeURIComponent(String(clientId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"results":{"props":{"state":{"enum":["ready","locked","empty"]},"period":{"enum":["7d","30d","90d","12m","month"]}}}}}) as GetTeamClientResultsOutput);
}

export interface GetTeamDayOutput {
  dayLabel: string;
  agenda: {
    id: string;
    kind: string;
    title: string;
    time: string | null;
    detail: string | null;
  }[];
  tasks: {
    id: string;
    title: string;
    notes: string | null;
    client: string | null;
    due: string | null;
    overdue: boolean;
    done: boolean;
  }[];
  edits: {
    id: string;
    title: string;
    client: string | null;
    deadline: string | null;
    late: boolean;
  }[];
  toReview: number;
  counters?: {
    toReview: number;
    atClient: number;
    feedback: number;
    unassignedEdits: number;
  };
  toPost?:
    | {
        id: string;
        client: string;
        title: string | null;
        status: string;
      }[]
    | null;
  socials?: {
    done: number;
    planned: number;
    posts: {
      clientId: string;
      client: string;
      logo: string | null;
      date: string;
      title: string | null;
      status: string;
      statusLabel: string;
      linked: boolean;
      linkedDetail: string | null;
    }[];
  } | null;
  nextMoment?: {
    id: string;
    title: string;
    client: string;
    date: string | null;
    day: string;
    time: string | null;
    location: string | null;
    status: string;
  } | null;
}
export function getTeamDay(): Promise<GetTeamDayOutput> {
  return api.get<GetTeamDayOutput>(`/api/public/team-day`);
}

export interface GetTeamLookupsOutput {
  clients: {
    id: string;
    name: string;
  }[];
  people: {
    id: string;
    name: string;
  }[];
  canAssignTasks: boolean;
}
export function getTeamLookups(): Promise<GetTeamLookupsOutput> {
  return api.get<GetTeamLookupsOutput>(`/api/public/team-lookups`);
}

export interface GetTeamPerformanceInput {
  period?: "7d" | "30d" | "90d";
}
export interface GetTeamPerformanceOutput {
  allowed: boolean;
  from: string | null;
  to: string | null;
  views: number;
  previousViews: number | null;
  change: number | null;
  videos: {
    id: string;
    title: string;
    client: string;
    views: number;
    cover: string | null;
    url: string | null;
  }[];
  rising: {
    clientId: string;
    client: string;
    logo: string | null;
    views: number;
    change: number;
  }[];
  falling: {
    clientId: string;
    client: string;
    logo: string | null;
    views: number;
    change: number;
  }[];
}
export function getTeamPerformance(input: GetTeamPerformanceInput = {}): Promise<GetTeamPerformanceOutput> {
  return api.get<GetTeamPerformanceOutput>(`/api/public/team-performance` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetTeamPushSettingsOutput {
  kinds: {
    clientChat: boolean;
    teamChat: boolean;
    clientVideo: boolean;
    assigned: boolean;
    internalReview: boolean;
    request: boolean;
    shootChange: boolean;
    shootReminder: boolean;
  };
  quiet: {
    on: boolean;
    from: string;
    to: string;
    weekend: boolean;
  };
}
export function getTeamPushSettings(): Promise<GetTeamPushSettingsOutput> {
  return api.get<GetTeamPushSettingsOutput>(`/api/public/team-push-settings`);
}

export interface GetTeamResultsInput {
  period?: "7d" | "30d" | "month" | "prev_month";
}
export interface GetTeamResultsOutput {
  allowed: boolean;
  period: "7d" | "30d" | "month" | "prev_month" | "__unknown__";
  rangeLabel: string;
  updatedAt: string | null;
  views: number | null;
  change: number | null;
  clients: {
    id: string;
    name: string;
    logo: string | null;
    linked: boolean;
    views: number | null;
    change: number | null;
    spark: (number | null)[];
    drop: boolean;
    quiet: boolean;
  }[];
  videos: {
    id: string;
    title: string;
    client: string;
    views: number;
    cover: string | null;
    url: string | null;
  }[];
}
export function getTeamResults(input: GetTeamResultsInput = {}): Promise<GetTeamResultsOutput> {
  return api.get<GetTeamResultsOutput>(`/api/public/team-results` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"period":{"enum":["7d","30d","month","prev_month"]}}}) as GetTeamResultsOutput);
}

export interface GetTeamRoomInput {
  roomId: string;
}
export interface GetTeamRoomOutput {
  name: string;
  messages: {
    id: string;
    fromHibe: boolean;
    senderName: string;
    senderAvatar?: string | null;
    mine: boolean;
    text: string;
    attachment?: {
      name: string;
      type: string;
      size: number | null;
      url: string;
      image: boolean;
    } | null;
    createdAt: string;
  }[];
}
export function getTeamRoom(input: GetTeamRoomInput): Promise<GetTeamRoomOutput> {
  const { roomId, ...rest } = input;
  return api.get<GetTeamRoomOutput>(`/api/public/team-rooms/${encodeURIComponent(String(roomId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTeamScriptInput {
  id: string;
}
export interface GetTeamScriptOutput {
  id: string;
  title: string;
  client: string;
  updated: string;
  shared: boolean;
  body: string;
  link: string | null;
}
export function getTeamScript(input: GetTeamScriptInput): Promise<GetTeamScriptOutput> {
  const { id, ...rest } = input;
  return api.get<GetTeamScriptOutput>(`/api/public/team-scripts/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTeamSocialsInput {
  day?: string;
}
export interface GetTeamSocialsOutput {
  today: string;
  weekStart: string;
  previousWeek: string;
  nextWeek: string;
  weekLabel: string;
  done: number;
  planned: number;
  days: {
    date: string;
    weekday: string;
    day: number;
    open: number;
  }[];
  posts: {
    clientId: string;
    client: string;
    logo: string | null;
    date: string;
    title: string | null;
    status: string;
    statusLabel: string;
    linked: boolean;
    linkedDetail: string | null;
  }[];
  deliveries: {
    clientId: string;
    client: string;
    logo: string | null;
    done: number;
    target: number;
    items: {
      id: string;
      title: string;
      status: string;
      statusLabel: string;
    }[];
  }[];
  statuses: {
    key: string;
    label: string;
    symbol: string;
  }[];
}
export function getTeamSocials(input: GetTeamSocialsInput = {}): Promise<GetTeamSocialsOutput> {
  return api.get<GetTeamSocialsOutput>(`/api/public/team-socials` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetTeamVideoInput {
  id: string;
}
export interface GetTeamVideoOutput {
  id: string;
  title: string;
  client: string;
  step: string;
  stepLabel: string;
  round: string;
  version: number;
  playUrl: string | null;
  comments: {
    id: string;
    number: number;
    timeSeconds: number;
    text: string;
    internal: boolean;
    resolved: boolean;
    author: string;
    earlier: boolean;
    createdAt: string;
  }[];
  approve: {
    label: string;
    confirm: string | null;
  } | null;
  commentMoves: boolean;
}
export function getTeamVideo(input: GetTeamVideoInput): Promise<GetTeamVideoOutput> {
  const { id, ...rest } = input;
  return api.get<GetTeamVideoOutput>(`/api/public/team-videos/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTeamVideoFrameInput {
  id: string;
}
export interface GetTeamVideoFrameOutput {
  url: string | null;
}
export function getTeamVideoFrame(input: GetTeamVideoFrameInput): Promise<GetTeamVideoFrameOutput> {
  const { id, ...rest } = input;
  return api.get<GetTeamVideoFrameOutput>(`/api/public/team-videos/${encodeURIComponent(String(id))}/frame` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface LinkTeamSocialPostInput {
  clientId: string;
  date: string;
  videoId?: string;
  editId?: string;
}
export interface LinkTeamSocialPostOutput {
  ok: boolean;
}
export function linkTeamSocialPost(input: LinkTeamSocialPostInput): Promise<LinkTeamSocialPostOutput> {
  return api.post<LinkTeamSocialPostOutput>(`/api/public/team-socials/link`, input);
}

export interface ListClientMilestonesOutput {
  milestones: {
    id: string;
    reached: string;
    reachedAt: string;
    title: string;
    label: string;
    views: number;
    url: string | null;
    thumb: string | null;
  }[];
}
export function listClientMilestones(): Promise<ListClientMilestonesOutput> {
  return api.get<ListClientMilestonesOutput>(`/api/public/client-milestones`);
}

export interface ListClientMomentCommentsInput {
  id: string;
}
export interface ListClientMomentCommentsOutput {
  comments: {
    id: string;
    author: string;
    mine: boolean;
    text: string;
    createdAt: string;
  }[];
}
export function listClientMomentComments(input: ListClientMomentCommentsInput): Promise<ListClientMomentCommentsOutput> {
  const { id, ...rest } = input;
  return api.get<ListClientMomentCommentsOutput>(`/api/public/client-moments/${encodeURIComponent(String(id))}/comments` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListClientMomentsOutput {
  confirmed: number;
  optional: number;
  moments: {
    id: string;
    title: string;
    typeLabel: string;
    status: "bevestigd" | "aangevraagd" | "afgerond" | "geannuleerd" | "__unknown__";
    statusLabel: string;
    active: boolean;
    dateLabel: string;
    date?: string | null;
    time: string | null;
    location: string | null;
    attendees: string[];
    script: string | null;
    notes: string | null;
    crew: string[];
    scripts: {
      id: string;
      title: string;
      body: string;
    }[];
  }[];
}
export function listClientMoments(): Promise<ListClientMomentsOutput> {
  return api.get<ListClientMomentsOutput>(`/api/public/client-moments`).then((data) => _knownEnums(data, {"props":{"moments":{"items":{"props":{"status":{"enum":["bevestigd","aangevraagd","afgerond","geannuleerd"]}}}}}}) as ListClientMomentsOutput);
}

export interface ListClientNotificationsOutput {
  unread: number;
  items: {
    id: string;
    ids: string[];
    text: string;
    bold: string | null;
    detail: string | null;
    at: string;
    read: boolean;
    avatar: string | null;
    logo: string | null;
    videoId: string | null;
    scope: string;
    to: string;
    targetId: string | null;
    seconds: number | null;
    action: string | null;
    editId: string | null;
  }[];
}
export function listClientNotifications(): Promise<ListClientNotificationsOutput> {
  return api.get<ListClientNotificationsOutput>(`/api/public/client-notifications`);
}

export interface ListClientScriptsOutput {
  scripts: {
    id: string;
    title: string;
    body: string;
    link: string | null;
    day: string | null;
    dateLabel: string;
  }[];
}
export function listClientScripts(): Promise<ListClientScriptsOutput> {
  return api.get<ListClientScriptsOutput>(`/api/public/client-scripts`);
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

export interface ListTeamChatsOutput {
  threads: {
    clientId: string;
    clientName: string;
    logo: string | null;
    preview: string;
    fromHibe: boolean;
    at: string;
    unread: number;
  }[];
  unread: number;
}
export function listTeamChats(): Promise<ListTeamChatsOutput> {
  return api.get<ListTeamChatsOutput>(`/api/public/team-chat`);
}

export interface ListTeamClientsOutput {
  clients: {
    id: string;
    name: string;
    logo: string | null;
    videoOnly: boolean;
    toReview: number;
    atClient: number;
  }[];
}
export function listTeamClients(): Promise<ListTeamClientsOutput> {
  return api.get<ListTeamClientsOutput>(`/api/public/team-clients`);
}

export interface ListTeamEditsInput {
  delivered?: boolean;
}
export interface ListTeamEditsOutput {
  edits: {
    id: string;
    title: string;
    clientId: string;
    client: string;
    editorId: string | null;
    editor: string | null;
    status: string;
    statusLabel: string;
    deadline: string | null;
    late: boolean;
  }[];
  statuses: {
    key: string;
    label: string;
  }[];
}
export function listTeamEdits(input: ListTeamEditsInput = {}): Promise<ListTeamEditsOutput> {
  return api.get<ListTeamEditsOutput>(`/api/public/team-edits` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListTeamMomentsOutput {
  moments: {
    id: string;
    title: string;
    client: string;
    date: string | null;
    day: string;
    time: string | null;
    location: string | null;
    status: string;
  }[];
}
export function listTeamMoments(): Promise<ListTeamMomentsOutput> {
  return api.get<ListTeamMomentsOutput>(`/api/public/team-moments`);
}

export interface ListTeamNotificationsOutput {
  unread: number;
  items: {
    id: string;
    ids: string[];
    text: string;
    bold: string | null;
    detail: string | null;
    at: string;
    read: boolean;
    avatar: string | null;
    logo: string | null;
    videoId: string | null;
    scope: string;
    to: string;
    targetId: string | null;
    seconds: number | null;
    action: string | null;
    editId: string | null;
  }[];
}
export function listTeamNotifications(): Promise<ListTeamNotificationsOutput> {
  return api.get<ListTeamNotificationsOutput>(`/api/public/team-notifications`);
}

export interface ListTeamRequestsInput {
  before?: string;
}
export interface ListTeamRequestsOutput {
  requests: {
    id: string;
    name: string;
    company: string | null;
    email: string;
    phone: string | null;
    message: string;
    summary: string | null;
    at: string;
    kind: string;
    kindLabel: string;
  }[];
  next: string | null;
}
export function listTeamRequests(input: ListTeamRequestsInput = {}): Promise<ListTeamRequestsOutput> {
  return api.get<ListTeamRequestsOutput>(`/api/public/team-requests` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListTeamRoomsOutput {
  rooms: {
    id: string;
    name: string;
    direct: boolean;
    avatar: string | null;
    unread: number;
  }[];
  unread: number;
}
export function listTeamRooms(): Promise<ListTeamRoomsOutput> {
  return api.get<ListTeamRoomsOutput>(`/api/public/team-rooms`);
}

export interface ListTeamScriptsOutput {
  scripts: {
    id: string;
    title: string;
    client: string;
    updated: string;
    shared: boolean;
  }[];
}
export function listTeamScripts(): Promise<ListTeamScriptsOutput> {
  return api.get<ListTeamScriptsOutput>(`/api/public/team-scripts`);
}

export interface ListTeamSocialPickableInput {
  clientId: string;
  date: string;
  all?: boolean;
  q?: string;
}
export interface ListTeamSocialPickableOutput {
  videos: {
    id: string;
    title: string;
    client: string;
    status: string;
    statusLabel: string;
  }[];
  edits: {
    id: string;
    title: string;
    client: string;
    statusLabel: string;
  }[];
}
export function listTeamSocialPickable(input: ListTeamSocialPickableInput): Promise<ListTeamSocialPickableOutput> {
  return api.get<ListTeamSocialPickableOutput>(`/api/public/team-socials/link` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListTeamVideosOutput {
  steps: {
    key: string;
    label: string;
    count: number;
  }[];
  videos: {
    id: string;
    title: string;
    client: string;
    step: string;
    round: string;
    waiting: string;
    late: boolean;
    openComments: number;
  }[];
}
export function listTeamVideos(): Promise<ListTeamVideosOutput> {
  return api.get<ListTeamVideosOutput>(`/api/public/team-videos`);
}

export interface MarkClientNotificationsReadInput {
  /**
   * @maxItems 200
   */
  ids?: string[];
}
export interface MarkClientNotificationsReadOutput {
  ok: boolean;
}
export function markClientNotificationsRead(input: MarkClientNotificationsReadInput = {}): Promise<MarkClientNotificationsReadOutput> {
  return api.post<MarkClientNotificationsReadOutput>(`/api/public/client-notifications/read`, input);
}

export interface MarkTeamNotificationsReadInput {
  /**
   * @maxItems 300
   */
  ids?: string[];
}
export interface MarkTeamNotificationsReadOutput {
  ok: boolean;
}
export function markTeamNotificationsRead(input: MarkTeamNotificationsReadInput = {}): Promise<MarkTeamNotificationsReadOutput> {
  return api.post<MarkTeamNotificationsReadOutput>(`/api/public/team-notifications/read`, input);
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

export interface RemoveMyAvatarInput {
  [k: string]: never | undefined;
}
export interface RemoveMyAvatarOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
  avatar: string | null;
}
export function removeMyAvatar(input: RemoveMyAvatarInput = {}): Promise<RemoveMyAvatarOutput> {
  return api.delete<RemoveMyAvatarOutput>(`/api/public/account-avatar` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface RequestAccountDeletionOutput {
  deletionRequestedAt: string | null;
}
export function requestAccountDeletion(): Promise<RequestAccountDeletionOutput> {
  return api.post<RequestAccountDeletionOutput>(`/api/public/client-account/deletion`);
}

export interface RequestClientMomentInput {
  title: string;
  type: "shoot" | "post" | "evenement" | "actie" | "idee";
  date?: string | null;
  startTime?: string | null;
  location?: string;
  notes?: string;
}
export interface RequestClientMomentOutput {
  moment: {
    id: string;
    title: string;
    typeLabel: string;
    status: "bevestigd" | "aangevraagd" | "afgerond" | "geannuleerd" | "__unknown__";
    statusLabel: string;
    active: boolean;
    dateLabel: string;
    date?: string | null;
    time: string | null;
    location: string | null;
    attendees: string[];
    script: string | null;
    notes: string | null;
    crew: string[];
    scripts: {
      id: string;
      title: string;
      body: string;
    }[];
  };
}
export function requestClientMoment(input: RequestClientMomentInput): Promise<RequestClientMomentOutput> {
  return api.post<RequestClientMomentOutput>(`/api/public/client-moments`, input).then((data) => _knownEnums(data, {"props":{"moment":{"props":{"status":{"enum":["bevestigd","aangevraagd","afgerond","geannuleerd"]}}}}}) as RequestClientMomentOutput);
}

export interface SaveTeamClientNoteInput {
  clientId: string;
  text: string;
}
export interface SaveTeamClientNoteOutput {
  internalNote: {
    text: string;
    updatedAt: string;
    author: string;
  } | null;
}
export function saveTeamClientNote(input: SaveTeamClientNoteInput): Promise<SaveTeamClientNoteOutput> {
  const { clientId, ...rest } = input;
  return api.put<SaveTeamClientNoteOutput>(`/api/public/team-results/${encodeURIComponent(String(clientId))}`, rest);
}

export interface SearchTeamInput {
  q: string;
}
export interface SearchTeamOutput {
  clients: {
    id: string;
    name: string;
  }[];
  videos: {
    id: string;
    title: string;
    client: string;
    step: string;
  }[];
}
export function searchTeam(input: SearchTeamInput): Promise<SearchTeamOutput> {
  return api.get<SearchTeamOutput>(`/api/public/team-search` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SendClientChatMessageInput {
  text?: string;
  attachment?: {
    path: string;
    name: string;
  };
}
export interface SendClientChatMessageOutput {
  id: string;
  fromHibe: boolean;
  senderName: string;
  senderAvatar?: string | null;
  mine: boolean;
  text: string;
  attachment?: {
    name: string;
    type: string;
    size: number | null;
    url: string;
    image: boolean;
  } | null;
  createdAt: string;
}
export function sendClientChatMessage(input: SendClientChatMessageInput = {}): Promise<SendClientChatMessageOutput> {
  return api.post<SendClientChatMessageOutput>(`/api/public/client-chat`, input);
}

export interface SendTeamChatMessageInput {
  clientId: string;
  text?: string;
  attachment?: {
    path: string;
    name: string;
  };
}
export interface SendTeamChatMessageOutput {
  id: string;
  fromHibe: boolean;
  senderName: string;
  senderAvatar?: string | null;
  mine: boolean;
  text: string;
  attachment?: {
    name: string;
    type: string;
    size: number | null;
    url: string;
    image: boolean;
  } | null;
  createdAt: string;
}
export function sendTeamChatMessage(input: SendTeamChatMessageInput): Promise<SendTeamChatMessageOutput> {
  const { clientId, ...rest } = input;
  return api.post<SendTeamChatMessageOutput>(`/api/public/team-chat/${encodeURIComponent(String(clientId))}`, rest);
}

export interface SendTeamRoomMessageInput {
  roomId: string;
  text?: string;
  attachment?: {
    path: string;
    name: string;
  };
}
export interface SendTeamRoomMessageOutput {
  id: string;
  fromHibe: boolean;
  senderName: string;
  senderAvatar?: string | null;
  mine: boolean;
  text: string;
  attachment?: {
    name: string;
    type: string;
    size: number | null;
    url: string;
    image: boolean;
  } | null;
  createdAt: string;
}
export function sendTeamRoomMessage(input: SendTeamRoomMessageInput): Promise<SendTeamRoomMessageOutput> {
  const { roomId, ...rest } = input;
  return api.post<SendTeamRoomMessageOutput>(`/api/public/team-rooms/${encodeURIComponent(String(roomId))}`, rest);
}

export interface SetMyAvatarInput {
  image: string;
}
export interface SetMyAvatarOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
  avatar: string | null;
}
export function setMyAvatar(input: SetMyAvatarInput): Promise<SetMyAvatarOutput> {
  return api.post<SetMyAvatarOutput>(`/api/public/account-avatar`, input);
}

export interface SetTeamSocialPostInput {
  clientId: string;
  date: string;
  status?: "none" | "to_post" | "internal_check" | "client_check" | "in_progress" | "to_schedule" | "scheduled";
  title?: string | null;
}
export interface SetTeamSocialPostOutput {
  ok: boolean;
}
export function setTeamSocialPost(input: SetTeamSocialPostInput): Promise<SetTeamSocialPostOutput> {
  return api.patch<SetTeamSocialPostOutput>(`/api/public/team-socials`, input);
}

export interface SetTeamTaskDoneInput {
  id: string;
  done: boolean;
}
export interface SetTeamTaskDoneOutput {
  id: string;
  done: boolean;
}
export function setTeamTaskDone(input: SetTeamTaskDoneInput): Promise<SetTeamTaskDoneOutput> {
  const { id, ...rest } = input;
  return api.patch<SetTeamTaskDoneOutput>(`/api/public/team-tasks/${encodeURIComponent(String(id))}`, rest);
}

export interface StartTeamUploadInput {
  clientId: string;
  title: string;
  fileName: string;
  size: number;
  mime?: string;
}
export interface StartTeamUploadOutput {
  itemId: string;
  versionId: string;
  partSize: number;
  urls: string[];
}
export function startTeamUpload(input: StartTeamUploadInput): Promise<StartTeamUploadOutput> {
  return api.post<StartTeamUploadOutput>(`/api/public/team-upload`, input);
}

export interface UnlinkTeamSocialPostInput {
  clientId: string;
  date: string;
}
export interface UnlinkTeamSocialPostOutput {
  ok: boolean;
}
export function unlinkTeamSocialPost(input: UnlinkTeamSocialPostInput): Promise<UnlinkTeamSocialPostOutput> {
  return api.delete<UnlinkTeamSocialPostOutput>(`/api/public/team-socials/link` + "?input=" + encodeURIComponent(JSON.stringify(input)));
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

export interface UpdateClientAccountInput {
  firstName: string;
  lastName: string;
  phone: string;
  notifyNewVideo: boolean;
}
export interface UpdateClientAccountOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  notifyNewVideo: boolean;
}
export function updateClientAccount(input: UpdateClientAccountInput): Promise<UpdateClientAccountOutput> {
  return api.patch<UpdateClientAccountOutput>(`/api/public/client-account`, input);
}

export interface UpdateClientSettingsInput {
  push: {
    newVideo?: boolean;
    chat?: boolean;
    moment?: boolean;
    post?: boolean;
    monthly?: boolean;
    milestone?: boolean;
  };
}
export interface UpdateClientSettingsOutput {
  push: {
    newVideo: boolean;
    chat: boolean;
    moment: boolean;
    post: boolean;
    monthly: boolean;
    milestone: boolean;
  };
  deletionRequestedAt: string | null;
}
export function updateClientSettings(input: UpdateClientSettingsInput): Promise<UpdateClientSettingsOutput> {
  return api.patch<UpdateClientSettingsOutput>(`/api/public/client-settings`, input);
}

export interface UpdateMyProfileInput {
  firstName: string;
  lastName: string;
  phone: string;
}
export interface UpdateMyProfileOutput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
  avatar: string | null;
}
export function updateMyProfile(input: UpdateMyProfileInput): Promise<UpdateMyProfileOutput> {
  return api.patch<UpdateMyProfileOutput>(`/api/public/account-profile`, input);
}

export interface UpdateTeamEditInput {
  id: string;
  editorId?: string | null;
  status?: "assign" | "todo" | "editing" | "on_hold" | "delivered";
}
export interface UpdateTeamEditOutput {
  id: string;
  title: string;
  clientId: string;
  client: string;
  editorId: string | null;
  editor: string | null;
  status: string;
  statusLabel: string;
  deadline: string | null;
  late: boolean;
}
export function updateTeamEdit(input: UpdateTeamEditInput): Promise<UpdateTeamEditOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateTeamEditOutput>(`/api/public/team-edits/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateTeamPushSettingsInput {
  kinds?: {
    clientChat?: boolean;
    teamChat?: boolean;
    clientVideo?: boolean;
    assigned?: boolean;
    internalReview?: boolean;
    request?: boolean;
    shootChange?: boolean;
    shootReminder?: boolean;
  };
  quiet?: {
    on?: boolean;
    from?: string;
    to?: string;
    weekend?: boolean;
  };
}
export interface UpdateTeamPushSettingsOutput {
  kinds: {
    clientChat: boolean;
    teamChat: boolean;
    clientVideo: boolean;
    assigned: boolean;
    internalReview: boolean;
    request: boolean;
    shootChange: boolean;
    shootReminder: boolean;
  };
  quiet: {
    on: boolean;
    from: string;
    to: string;
    weekend: boolean;
  };
}
export function updateTeamPushSettings(input: UpdateTeamPushSettingsInput = {}): Promise<UpdateTeamPushSettingsOutput> {
  return api.patch<UpdateTeamPushSettingsOutput>(`/api/public/team-push-settings`, input);
}
