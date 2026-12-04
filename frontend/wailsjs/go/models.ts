export namespace store {
  export class Recent {
    path: string;
    name: string;
    openedAt: number;

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.path = source["path"];
      this.name = source["name"];
      this.openedAt = source["openedAt"];
    }
  }

  export class Settings {
    theme: string;
    previewFont: string;
    fontSize: number;
    lineHeight: number;
    measure: number;
    editorFontSize: number;
    syncScroll: boolean;
    autoSave: boolean;
    showSidebar: boolean;
    workspace: string;
    lastFile: string;
    recent: Recent[];

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.theme = source["theme"];
      this.previewFont = source["previewFont"];
      this.fontSize = source["fontSize"];
      this.lineHeight = source["lineHeight"];
      this.measure = source["measure"];
      this.editorFontSize = source["editorFontSize"];
      this.syncScroll = source["syncScroll"];
      this.autoSave = source["autoSave"];
      this.showSidebar = source["showSidebar"];
      this.workspace = source["workspace"];
      this.lastFile = source["lastFile"];
      this.recent = (source["recent"] || []).map(
        (item: any) => new Recent(item),
      );
    }
  }

  export class Preferences {
    theme: string;
    previewFont: string;
    fontSize: number;
    lineHeight: number;
    measure: number;
    editorFontSize: number;
    syncScroll: boolean;
    autoSave: boolean;
    showSidebar: boolean;

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.theme = source["theme"];
      this.previewFont = source["previewFont"];
      this.fontSize = source["fontSize"];
      this.lineHeight = source["lineHeight"];
      this.measure = source["measure"];
      this.editorFontSize = source["editorFontSize"];
      this.syncScroll = source["syncScroll"];
      this.autoSave = source["autoSave"];
      this.showSidebar = source["showSidebar"];
    }
  }
}

export namespace files {
  export class Node {
    name: string;
    path: string;
    isDir: boolean;
    children?: Node[];

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.name = source["name"];
      this.path = source["path"];
      this.isDir = source["isDir"];
      this.children = (source["children"] || []).map(
        (item: any) => new Node(item),
      );
    }
  }
}

export namespace main {
  export class Document {
    path: string;
    name: string;
    dir: string;
    content: string;

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.path = source["path"];
      this.name = source["name"];
      this.dir = source["dir"];
      this.content = source["content"];
    }
  }

  export class Workspace {
    root: string;
    name: string;
    tree: files.Node;

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.root = source["root"];
      this.name = source["name"];
      this.tree = new files.Node(source["tree"]);
    }
  }

  export class Bootstrap {
    settings: store.Settings;
    configDir: string;
    version: string;
    settingsError: string;

    constructor(source: any = {}) {
      if ("string" === typeof source) source = JSON.parse(source);
      this.settings = new store.Settings(source["settings"]);
      this.configDir = source["configDir"];
      this.version = source["version"];
      this.settingsError = source["settingsError"];
    }
  }
}
