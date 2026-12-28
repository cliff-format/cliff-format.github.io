export interface ApiField {
  id?: string;
  name: string;
  signature: string;
  meaning: string;
  link?: string;
  target?: string;
}

export interface ApiRecord {
  id: string;
  slug: string;
  name: string;
  signature: string;
  purpose: string;
  result?: string;
  example: string;
  kind: "type" | "value" | "fn";
  args: ApiField[];
  fields: ApiField[];
  dataClass?: boolean;
}

export interface ApiGroup {
  group: string;
  title: string;
  items: (ApiRecord & { category: string; methods: ApiRecord[] })[];
}

export function reference(
  sdk: "javascript" | "python" | "dotnet",
  snapshot: Record<string, Record<string, string>>,
  version: string,
  release: string,
  english: boolean,
): ApiGroup[];

type Sdk = "javascript" | "python" | "dotnet";
export function sdkRelease(sdk: Sdk, version: string): string;
export function apiModules(
  sdk: Sdk,
  snapshot: Record<string, Record<string, string>>,
  version: string,
  english: boolean,
  translations?: Record<string, string>,
): (ApiGroup & { slug: string })[];
