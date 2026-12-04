// @ts-check
// This file is written by hand to mirror the Go bindings. Run `wails generate module`
// to regenerate it from app.go once the Wails CLI is installed.

export function AddRecent(arg1) {
  return window['go']['main']['App']['AddRecent'](arg1);
}

export function Bootstrap() {
  return window['go']['main']['App']['Bootstrap']();
}

export function ClearRecent() {
  return window['go']['main']['App']['ClearRecent']();
}

export function ConfigDir() {
  return window['go']['main']['App']['ConfigDir']();
}

export function ExportHTML(arg1, arg2) {
  return window['go']['main']['App']['ExportHTML'](arg1, arg2);
}

export function LoadWorkspace(arg1) {
  return window['go']['main']['App']['LoadWorkspace'](arg1);
}

export function OpenExternal(arg1) {
  return window['go']['main']['App']['OpenExternal'](arg1);
}

export function OpenFolder() {
  return window['go']['main']['App']['OpenFolder']();
}

export function OpenFile() {
  return window['go']['main']['App']['OpenFile']();
}

export function PrintWindow() {
  return window['go']['main']['App']['PrintWindow']();
}

export function Quit() {
  return window['go']['main']['App']['Quit']();
}

export function ReadDocument(arg1) {
  return window['go']['main']['App']['ReadDocument'](arg1);
}

export function RefreshWorkspace(arg1) {
  return window['go']['main']['App']['RefreshWorkspace'](arg1);
}

export function RemoveRecent(arg1) {
  return window['go']['main']['App']['RemoveRecent'](arg1);
}

export function RevealInFinder(arg1) {
  return window['go']['main']['App']['RevealInFinder'](arg1);
}

export function SaveDocument(arg1, arg2) {
  return window['go']['main']['App']['SaveDocument'](arg1, arg2);
}

export function SaveDocumentAs(arg1, arg2) {
  return window['go']['main']['App']['SaveDocumentAs'](arg1, arg2);
}

export function SavePreferences(arg1) {
  return window['go']['main']['App']['SavePreferences'](arg1);
}

export function SetDirty(arg1) {
  return window['go']['main']['App']['SetDirty'](arg1);
}

export function SetTitle(arg1) {
  return window['go']['main']['App']['SetTitle'](arg1);
}

export function Settings() {
  return window['go']['main']['App']['Settings']();
}
