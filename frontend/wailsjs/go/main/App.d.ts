// This file is written by hand to mirror the Go bindings.
import { main } from "../models";
import { store } from "../models";
import { files } from "../models";

export function AddRecent(arg1: string): Promise<store.Settings>;

export function Bootstrap(): Promise<main.Bootstrap>;

export function ClearRecent(): Promise<store.Settings>;

export function ConfigDir(): Promise<string>;

export function ExportHTML(arg1: string, arg2: string): Promise<string>;

export function LoadWorkspace(arg1: string): Promise<main.Workspace>;

export function OpenExternal(arg1: string): Promise<void>;

export function OpenFile(): Promise<main.Document | null>;

export function OpenFolder(): Promise<main.Workspace | null>;

export function OpenFile(): Promise<main.Document | null>;

export function PrintWindow(): Promise<void>;

export function Quit(): Promise<void>;

export function ReadDocument(arg1: string): Promise<main.Document>;

export function RefreshWorkspace(arg1: string): Promise<main.Workspace>;

export function RemoveRecent(arg1: string): Promise<store.Settings>;

export function RevealInFinder(arg1: string): Promise<void>;

export function SaveDocument(
  arg1: string,
  arg2: string,
): Promise<store.Settings>;

export function SaveDocumentAs(
  arg1: string,
  arg2: string,
): Promise<main.Document | null>;

export function SavePreferences(arg1: store.Preferences): Promise<store.Settings>;

export function SetDirty(arg1: boolean): Promise<void>;

export function SetTitle(arg1: string): Promise<void>;

export function Settings(): Promise<store.Settings>;

export type { files };
