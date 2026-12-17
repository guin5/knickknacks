/*! @ffmpeg/ffmpeg
MIT License

Copyright (c) 2019 Jerome Wu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // js/util.js
  function configurePdfWorker() {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  }
  function loadScript(url) {
    const cache = loadScript._cache;
    if (cache[url]) return cache[url];
    cache[url] = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = url;
      if (new URL(s.src).origin !== location.origin) s.crossOrigin = "anonymous";
      s.onload = resolve;
      s.onerror = () => {
        delete cache[url];
        reject(new Error("Failed to load " + url));
      };
      document.head.appendChild(s);
    });
    return cache[url];
  }
  function loadScripts(urls, { sequential = false } = {}) {
    return sequential ? urls.reduce((previous, url) => previous.then(() => loadScript(url)), Promise.resolve()) : Promise.all(urls.map(loadScript));
  }
  function setToolStatus(prefix, message = "", { state = "working", value = null, max = 1, retry = false } = {}) {
    const status = document.getElementById(`${prefix}Status`);
    status.hidden = !message;
    status.dataset.state = state;
    status.querySelector(".tool-status-message").textContent = message;
    status.querySelector(".tool-retry").hidden = !retry;
    const progress2 = status.querySelector("progress");
    progress2.hidden = !message || state === "error" || state === "success";
    progress2.max = Math.max(1, max);
    if (value === null) progress2.removeAttribute("value");
    else progress2.value = value;
  }
  function setFileToolBusy(prefix, busy2, { disabled = busy2 } = {}) {
    document.getElementById(`${prefix}Dropzone`).setAttribute("aria-busy", String(busy2));
    document.getElementById(`${prefix}FileInput`).disabled = disabled;
    document.getElementById(`${prefix}BrowseBtn`).disabled = disabled;
  }
  function yieldToBrowser() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }
  function getDeviceRamGB() {
    return navigator.deviceMemory && navigator.deviceMemory > 0 ? navigator.deviceMemory : 4;
  }
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function checkFileSize(file, maxMb) {
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size > maxBytes) {
      return `File is ${formatBytes(file.size)} \u2014 the limit for this tool is ${maxMb} MB. Try a smaller file.`;
    }
    return null;
  }
  function formatBytes(bytes) {
    if (!bytes) return "0 KB";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + " " + units[i];
  }
  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }
  function getExt(filename) {
    return filename.toLowerCase().split(".").pop() || "";
  }
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  }
  function createFsTipController(fsTipEl) {
    let fsTipTimer = null;
    return {
      show() {
        if (!fsTipEl) return;
        fsTipEl.hidden = false;
        clearTimeout(fsTipTimer);
        fsTipTimer = setTimeout(() => {
          fsTipEl.hidden = true;
        }, 4e3);
      },
      hide() {
        if (fsTipEl) fsTipEl.hidden = true;
        clearTimeout(fsTipTimer);
      }
    };
  }
  function wireDropzone(drop, input2, btn, cb) {
    drop.addEventListener("click", (e) => {
      if (!input2.disabled && e.target !== input2) input2.click();
    });
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!input2.disabled) input2.click();
    });
    drop.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (!input2.disabled) drop.classList.add("dragover");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("dragover");
      if (!input2.disabled && e.dataTransfer.files.length) cb(e.dataTransfer.files);
    });
    input2.addEventListener("change", (e) => {
      if (!input2.disabled && e.target.files.length) cb(e.target.files);
      input2.value = "";
    });
  }
  var PDF_LIB_URL, PDF_JS_URL, JSZIP_URL, RAM_GB, MAX_CONVERT_MB, MAX_MERGE_MB, MAX_RASTER_MP;
  var init_util = __esm({
    "js/util.js"() {
      PDF_LIB_URL = "https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js";
      PDF_JS_URL = "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js";
      JSZIP_URL = "./vendor/epub/jszip-3.10.1.min.js";
      loadScript._cache = {};
      RAM_GB = getDeviceRamGB();
      MAX_CONVERT_MB = 50;
      MAX_MERGE_MB = clamp(Math.round(RAM_GB * 25), 50, 200);
      MAX_RASTER_MP = clamp(Math.round(RAM_GB * 30), 25, 200);
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/const.js
  var CORE_VERSION, CORE_URL, FFMessageType;
  var init_const = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/const.js"() {
      CORE_VERSION = "0.12.9";
      CORE_URL = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd/ffmpeg-core.js`;
      (function(FFMessageType2) {
        FFMessageType2["LOAD"] = "LOAD";
        FFMessageType2["EXEC"] = "EXEC";
        FFMessageType2["FFPROBE"] = "FFPROBE";
        FFMessageType2["WRITE_FILE"] = "WRITE_FILE";
        FFMessageType2["READ_FILE"] = "READ_FILE";
        FFMessageType2["DELETE_FILE"] = "DELETE_FILE";
        FFMessageType2["RENAME"] = "RENAME";
        FFMessageType2["CREATE_DIR"] = "CREATE_DIR";
        FFMessageType2["LIST_DIR"] = "LIST_DIR";
        FFMessageType2["DELETE_DIR"] = "DELETE_DIR";
        FFMessageType2["ERROR"] = "ERROR";
        FFMessageType2["DOWNLOAD"] = "DOWNLOAD";
        FFMessageType2["PROGRESS"] = "PROGRESS";
        FFMessageType2["LOG"] = "LOG";
        FFMessageType2["MOUNT"] = "MOUNT";
        FFMessageType2["UNMOUNT"] = "UNMOUNT";
      })(FFMessageType || (FFMessageType = {}));
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/utils.js
  var getMessageID;
  var init_utils = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/utils.js"() {
      getMessageID = /* @__PURE__ */ (() => {
        let messageID = 0;
        return () => messageID++;
      })();
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/errors.js
  var ERROR_UNKNOWN_MESSAGE_TYPE, ERROR_NOT_LOADED, ERROR_TERMINATED, ERROR_IMPORT_FAILURE;
  var init_errors = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/errors.js"() {
      ERROR_UNKNOWN_MESSAGE_TYPE = new Error("unknown message type");
      ERROR_NOT_LOADED = new Error("ffmpeg is not loaded, call `await ffmpeg.load()` first");
      ERROR_TERMINATED = new Error("called FFmpeg.terminate()");
      ERROR_IMPORT_FAILURE = new Error("failed to import ffmpeg-core.js");
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/classes.js
  var FFmpeg;
  var init_classes = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/classes.js"() {
      init_const();
      init_utils();
      init_errors();
      FFmpeg = class {
        #worker = null;
        /**
         * #resolves and #rejects tracks Promise resolves and rejects to
         * be called when we receive message from web worker.
         */
        #resolves = {};
        #rejects = {};
        #logEventCallbacks = [];
        #progressEventCallbacks = [];
        loaded = false;
        /**
         * register worker message event handlers.
         */
        #registerHandlers = () => {
          if (this.#worker) {
            this.#worker.onmessage = ({ data: { id, type, data } }) => {
              switch (type) {
                case FFMessageType.LOAD:
                  this.loaded = true;
                  this.#resolves[id](data);
                  break;
                case FFMessageType.MOUNT:
                case FFMessageType.UNMOUNT:
                case FFMessageType.EXEC:
                case FFMessageType.FFPROBE:
                case FFMessageType.WRITE_FILE:
                case FFMessageType.READ_FILE:
                case FFMessageType.DELETE_FILE:
                case FFMessageType.RENAME:
                case FFMessageType.CREATE_DIR:
                case FFMessageType.LIST_DIR:
                case FFMessageType.DELETE_DIR:
                  this.#resolves[id](data);
                  break;
                case FFMessageType.LOG:
                  this.#logEventCallbacks.forEach((f) => f(data));
                  break;
                case FFMessageType.PROGRESS:
                  this.#progressEventCallbacks.forEach((f) => f(data));
                  break;
                case FFMessageType.ERROR:
                  this.#rejects[id](data);
                  break;
              }
              delete this.#resolves[id];
              delete this.#rejects[id];
            };
          }
        };
        /**
         * Generic function to send messages to web worker.
         */
        #send = ({ type, data }, trans = [], signal) => {
          if (!this.#worker) {
            return Promise.reject(ERROR_NOT_LOADED);
          }
          return new Promise((resolve, reject) => {
            const id = getMessageID();
            this.#worker && this.#worker.postMessage({ id, type, data }, trans);
            this.#resolves[id] = resolve;
            this.#rejects[id] = reject;
            signal?.addEventListener("abort", () => {
              reject(new DOMException(`Message # ${id} was aborted`, "AbortError"));
            }, { once: true });
          });
        };
        on(event, callback) {
          if (event === "log") {
            this.#logEventCallbacks.push(callback);
          } else if (event === "progress") {
            this.#progressEventCallbacks.push(callback);
          }
        }
        off(event, callback) {
          if (event === "log") {
            this.#logEventCallbacks = this.#logEventCallbacks.filter((f) => f !== callback);
          } else if (event === "progress") {
            this.#progressEventCallbacks = this.#progressEventCallbacks.filter((f) => f !== callback);
          }
        }
        /**
         * Loads ffmpeg-core inside web worker. It is required to call this method first
         * as it initializes WebAssembly and other essential variables.
         *
         * @category FFmpeg
         * @returns `true` if ffmpeg core is loaded for the first time.
         */
        load = ({ classWorkerURL, ...config } = {}, { signal } = {}) => {
          if (!this.#worker) {
            this.#worker = classWorkerURL ? new Worker(new URL(classWorkerURL, document.baseURI), {
              type: "module"
            }) : (
              // We need to duplicated the code here to enable webpack
              // to bundle worekr.js here.
              new Worker(new URL("./worker.js", document.baseURI), {
                type: "module"
              })
            );
            this.#registerHandlers();
          }
          return this.#send({
            type: FFMessageType.LOAD,
            data: config
          }, void 0, signal);
        };
        /**
         * Execute ffmpeg command.
         *
         * @remarks
         * To avoid common I/O issues, ["-nostdin", "-y"] are prepended to the args
         * by default.
         *
         * @example
         * ```ts
         * const ffmpeg = new FFmpeg();
         * await ffmpeg.load();
         * await ffmpeg.writeFile("video.avi", ...);
         * // ffmpeg -i video.avi video.mp4
         * await ffmpeg.exec(["-i", "video.avi", "video.mp4"]);
         * const data = ffmpeg.readFile("video.mp4");
         * ```
         *
         * @returns `0` if no error, `!= 0` if timeout (1) or error.
         * @category FFmpeg
         */
        exec = (args, timeout = -1, { signal } = {}) => this.#send({
          type: FFMessageType.EXEC,
          data: { args, timeout }
        }, void 0, signal);
        /**
         * Execute ffprobe command.
         *
         * @example
         * ```ts
         * const ffmpeg = new FFmpeg();
         * await ffmpeg.load();
         * await ffmpeg.writeFile("video.avi", ...);
         * // Getting duration of a video in seconds: ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 video.avi -o output.txt
         * await ffmpeg.ffprobe(["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", "video.avi", "-o", "output.txt"]);
         * const data = ffmpeg.readFile("output.txt");
         * ```
         *
         * @returns `0` if no error, `!= 0` if timeout (1) or error.
         * @category FFmpeg
         */
        ffprobe = (args, timeout = -1, { signal } = {}) => this.#send({
          type: FFMessageType.FFPROBE,
          data: { args, timeout }
        }, void 0, signal);
        /**
         * Terminate all ongoing API calls and terminate web worker.
         * `FFmpeg.load()` must be called again before calling any other APIs.
         *
         * @category FFmpeg
         */
        terminate = () => {
          const ids = Object.keys(this.#rejects);
          for (const id of ids) {
            this.#rejects[id](ERROR_TERMINATED);
            delete this.#rejects[id];
            delete this.#resolves[id];
          }
          if (this.#worker) {
            this.#worker.terminate();
            this.#worker = null;
            this.loaded = false;
          }
        };
        /**
         * Write data to ffmpeg.wasm.
         *
         * @example
         * ```ts
         * const ffmpeg = new FFmpeg();
         * await ffmpeg.load();
         * await ffmpeg.writeFile("video.avi", await fetchFile("../video.avi"));
         * await ffmpeg.writeFile("text.txt", "hello world");
         * ```
         *
         * @category File System
         */
        writeFile = (path, data, { signal } = {}) => {
          const trans = [];
          if (data instanceof Uint8Array) {
            trans.push(data.buffer);
          }
          return this.#send({
            type: FFMessageType.WRITE_FILE,
            data: { path, data }
          }, trans, signal);
        };
        mount = (fsType, options2, mountPoint) => {
          const trans = [];
          return this.#send({
            type: FFMessageType.MOUNT,
            data: { fsType, options: options2, mountPoint }
          }, trans);
        };
        unmount = (mountPoint) => {
          const trans = [];
          return this.#send({
            type: FFMessageType.UNMOUNT,
            data: { mountPoint }
          }, trans);
        };
        /**
         * Read data from ffmpeg.wasm.
         *
         * @example
         * ```ts
         * const ffmpeg = new FFmpeg();
         * await ffmpeg.load();
         * const data = await ffmpeg.readFile("video.mp4");
         * ```
         *
         * @category File System
         */
        readFile = (path, encoding = "binary", { signal } = {}) => this.#send({
          type: FFMessageType.READ_FILE,
          data: { path, encoding }
        }, void 0, signal);
        /**
         * Delete a file.
         *
         * @category File System
         */
        deleteFile = (path, { signal } = {}) => this.#send({
          type: FFMessageType.DELETE_FILE,
          data: { path }
        }, void 0, signal);
        /**
         * Rename a file or directory.
         *
         * @category File System
         */
        rename = (oldPath, newPath, { signal } = {}) => this.#send({
          type: FFMessageType.RENAME,
          data: { oldPath, newPath }
        }, void 0, signal);
        /**
         * Create a directory.
         *
         * @category File System
         */
        createDir = (path, { signal } = {}) => this.#send({
          type: FFMessageType.CREATE_DIR,
          data: { path }
        }, void 0, signal);
        /**
         * List directory contents.
         *
         * @category File System
         */
        listDir = (path, { signal } = {}) => this.#send({
          type: FFMessageType.LIST_DIR,
          data: { path }
        }, void 0, signal);
        /**
         * Delete an empty directory.
         *
         * @category File System
         */
        deleteDir = (path, { signal } = {}) => this.#send({
          type: FFMessageType.DELETE_DIR,
          data: { path }
        }, void 0, signal);
      };
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/types.js
  var FFFSType;
  var init_types = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/types.js"() {
      (function(FFFSType2) {
        FFFSType2["MEMFS"] = "MEMFS";
        FFFSType2["NODEFS"] = "NODEFS";
        FFFSType2["NODERAWFS"] = "NODERAWFS";
        FFFSType2["IDBFS"] = "IDBFS";
        FFFSType2["WORKERFS"] = "WORKERFS";
        FFFSType2["PROXYFS"] = "PROXYFS";
      })(FFFSType || (FFFSType = {}));
    }
  });

  // node_modules/@ffmpeg/ffmpeg/dist/esm/index.js
  var init_esm = __esm({
    "node_modules/@ffmpeg/ffmpeg/dist/esm/index.js"() {
      init_classes();
      init_types();
    }
  });

  // ffmpeg-worker:ffmpeg-worker-source
  var ffmpeg_worker_source_default;
  var init_ffmpeg_worker_source = __esm({
    "ffmpeg-worker:ffmpeg-worker-source"() {
      ffmpeg_worker_source_default = 'var u="0.12.9",R=`https://unpkg.com/@ffmpeg/core@${u}/dist/umd/ffmpeg-core.js`,s;(function(t){t.LOAD="LOAD",t.EXEC="EXEC",t.FFPROBE="FFPROBE",t.WRITE_FILE="WRITE_FILE",t.READ_FILE="READ_FILE",t.DELETE_FILE="DELETE_FILE",t.RENAME="RENAME",t.CREATE_DIR="CREATE_DIR",t.LIST_DIR="LIST_DIR",t.DELETE_DIR="DELETE_DIR",t.ERROR="ERROR",t.DOWNLOAD="DOWNLOAD",t.PROGRESS="PROGRESS",t.LOG="LOG",t.MOUNT="MOUNT",t.UNMOUNT="UNMOUNT"})(s||(s={}));var a=new Error("unknown message type"),f=new Error("ffmpeg is not loaded, call `await ffmpeg.load()` first"),F=new Error("called FFmpeg.terminate()"),O=new Error("failed to import ffmpeg-core.js");var r,l=async({coreURL:t,wasmURL:o,workerURL:e})=>{let n=!r;try{t||(t=R),importScripts(t)}catch{if((!t||t===R)&&(t=R.replace("/umd/","/esm/")),self.createFFmpegCore=(await import(t)).default,!self.createFFmpegCore)throw O}let E=t,c=o||t.replace(/.js$/g,".wasm"),m=e||t.replace(/.js$/g,".worker.js");return r=await self.createFFmpegCore({mainScriptUrlOrBlob:`${E}#${btoa(JSON.stringify({wasmURL:c,workerURL:m}))}`}),r.setLogger(i=>self.postMessage({type:s.LOG,data:i})),r.setProgress(i=>self.postMessage({type:s.PROGRESS,data:i})),n},D=({args:t,timeout:o=-1})=>{r.setTimeout(o),r.exec(...t);let e=r.ret;return r.reset(),e},I=({args:t,timeout:o=-1})=>{r.setTimeout(o),r.ffprobe(...t);let e=r.ret;return r.reset(),e},S=({path:t,data:o})=>(r.FS.writeFile(t,o),!0),p=({path:t,encoding:o})=>r.FS.readFile(t,{encoding:o}),L=({path:t})=>(r.FS.unlink(t),!0),A=({oldPath:t,newPath:o})=>(r.FS.rename(t,o),!0),N=({path:t})=>(r.FS.mkdir(t),!0),T=({path:t})=>{let o=r.FS.readdir(t),e=[];for(let n of o){let E=r.FS.stat(`${t}/${n}`),c=r.FS.isDir(E.mode);e.push({name:n,isDir:c})}return e},w=({path:t})=>(r.FS.rmdir(t),!0),k=({fsType:t,options:o,mountPoint:e})=>{let n=t,E=r.FS.filesystems[n];return E?(r.FS.mount(E,o,e),!0):!1},_=({mountPoint:t})=>(r.FS.unmount(t),!0);self.onmessage=async({data:{id:t,type:o,data:e}})=>{let n=[],E;try{if(o!==s.LOAD&&!r)throw f;switch(o){case s.LOAD:E=await l(e);break;case s.EXEC:E=D(e);break;case s.FFPROBE:E=I(e);break;case s.WRITE_FILE:E=S(e);break;case s.READ_FILE:E=p(e);break;case s.DELETE_FILE:E=L(e);break;case s.RENAME:E=A(e);break;case s.CREATE_DIR:E=N(e);break;case s.LIST_DIR:E=T(e);break;case s.DELETE_DIR:E=w(e);break;case s.MOUNT:E=k(e);break;case s.UNMOUNT:E=_(e);break;default:throw a}}catch(c){self.postMessage({id:t,type:s.ERROR,data:c.toString()});return}E instanceof Uint8Array&&n.push(E.buffer),self.postMessage({id:t,type:o,data:E},n)};\n';
    }
  });

  // js/video.js
  var video_exports = {};
  __export(video_exports, {
    VideoEngineLoadError: () => VideoEngineLoadError,
    convertVideo: () => convertVideo
  });
  async function convertVideo(file, fmt, { signal, onReady }) {
    const { type, args } = FORMATS[fmt];
    const ffmpeg = new FFmpeg();
    const workerURL = URL.createObjectURL(new Blob([ffmpeg_worker_source_default], { type: "text/javascript" }));
    const stop = () => ffmpeg.terminate();
    signal.addEventListener("abort", stop, { once: true });
    let missingAudio = false;
    if (fmt === "mp3") {
      ffmpeg.on("log", ({ message }) => {
        if (message.includes("Stream map '0:a:0' matches no streams")) missingAudio = true;
      });
    }
    try {
      signal.throwIfAborted();
      try {
        await ffmpeg.load({ classWorkerURL: workerURL, coreURL: CORE_URL2 }, { signal: AbortSignal.timeout(12e4) });
      } catch (error2) {
        signal.throwIfAborted();
        throw new VideoEngineLoadError("Could not load the video converter. Check your connection and retry.", { cause: error2 });
      }
      onReady();
      const input2 = new Uint8Array(await file.arrayBuffer());
      signal.throwIfAborted();
      await ffmpeg.writeFile("input", input2);
      const outputPath = `output.${fmt}`;
      const code = await ffmpeg.exec(["-nostdin", "-i", "input", ...args, outputPath]);
      if (missingAudio) throw new Error("This video has no audio track to extract.");
      if (code !== 0) throw new Error("Could not convert this video. The file may be damaged or use an unsupported codec.");
      const output = await ffmpeg.readFile(outputPath);
      if (!output.byteLength) throw new Error("The conversion produced an empty file.");
      return new Blob([output], { type });
    } finally {
      signal.removeEventListener("abort", stop);
      stop();
      URL.revokeObjectURL(workerURL);
    }
  }
  var CORE_URL2, VIDEO_STREAMS, FORMATS, VideoEngineLoadError;
  var init_video = __esm({
    "js/video.js"() {
      init_esm();
      init_ffmpeg_worker_source();
      CORE_URL2 = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js";
      VIDEO_STREAMS = ["-map", "0:V:0", "-map", "0:a:0?"];
      FORMATS = {
        mp4: {
          type: "video/mp4",
          args: [
            ...VIDEO_STREAMS,
            "-vf",
            "pad=ceil(iw/2)*2:ceil(ih/2)*2",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart"
          ]
        },
        webm: {
          type: "video/webm",
          args: [
            ...VIDEO_STREAMS,
            "-c:v",
            "libvpx",
            "-deadline",
            "realtime",
            "-cpu-used",
            "4",
            "-crf",
            "10",
            "-b:v",
            "2M",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "libopus"
          ]
        },
        mp3: {
          type: "audio/mpeg",
          args: ["-map", "0:a:0", "-vn", "-c:a", "libmp3lame", "-q:a", "2", "-ac", "2"]
        }
      };
      VideoEngineLoadError = class extends Error {
      };
    }
  });

  // js/pdf.js
  var pdf_exports = {};
  var init_pdf = __esm({
    "js/pdf.js"() {
      init_util();
      try {
        (function() {
          const THUMB_WINDOW = 15;
          let documents = [];
          let docMap = {};
          let busy2 = false;
          const docList = document.getElementById("docList");
          const btn = document.getElementById("mrExportBtn");
          const moveStatus = document.getElementById("mrMoveStatus");
          let moveAnnouncement;
          const mrErr = document.getElementById("mrError");
          function showMrError(msg) {
            if (mrErr) {
              mrErr.textContent = msg;
              mrErr.hidden = false;
            }
          }
          function totalPages() {
            return documents.reduce((n, d) => n + d.pages.length, 0);
          }
          function syncControls() {
            btn.disabled = busy2 || totalPages() === 0;
            btn.classList.toggle("is-empty", totalPages() === 0);
          }
          function setBusy2(value) {
            busy2 = value;
            setFileToolBusy("mr", value);
            docList.inert = value;
            docList.setAttribute("aria-busy", String(value));
            syncControls();
          }
          function isWindowIndex(i, n) {
            return n <= THUMB_WINDOW * 2 || i < THUMB_WINDOW || i >= n - THUMB_WINDOW;
          }
          function moveButtons(label) {
            return `<span class="pdf-move-controls">
      <button type="button" class="pdf-move" data-action="move-earlier" aria-label="Move ${label} earlier" title="Move earlier">\u2191</button>
      <button type="button" class="pdf-move" data-action="move-later" aria-label="Move ${label} later" title="Move later">\u2193</button>
    </span>`;
          }
          function makePageCard(page, windowed, loaded) {
            const card = document.createElement("div");
            card.className = "page-card";
            card.dataset.homeDoc = page.homeDocId;
            card.dataset.pageIdx = page.pageIdx;
            card.dataset.origNum = page.origNum;
            const preview = document.createElement("div");
            preview.className = "pdf-page-preview";
            if (windowed) {
              if (loaded) card.dataset.imgSrc = page.imgSrc;
              card.classList.add(loaded ? "has-thumb" : "page-loading");
              preview.innerHTML = `
        ${loaded ? `<img src="${page.imgSrc}" alt="Page ${page.origNum}">` : '<img alt="Page ' + page.origNum + '">'}
        <span class="thumb-badge">p.${page.origNum}</span>
        <button type="button" class="thumb-remove" data-action="remove-page" aria-label="Remove page">&times;</button>`;
            } else {
              card.classList.add("page-placeholder");
              preview.innerHTML = `
        <span class="page-ellipsis">&hellip;</span>
        <span class="thumb-badge">p.${page.origNum}</span>
        <button type="button" class="thumb-remove" data-action="remove-page" aria-label="Remove page">&times;</button>`;
            }
            card.appendChild(preview);
            card.insertAdjacentHTML("beforeend", moveButtons(`page ${page.origNum}`));
            return card;
          }
          function enablePageDrag(body) {
            if (typeof Sortable === "undefined" || body._sortable) return;
            body._sortable = new Sortable(body, {
              group: "mr-pages",
              draggable: ".page-card",
              filter: "button",
              preventOnFilter: false,
              animation: 150,
              onEnd: syncFromDOM
            });
          }
          function renderDoc(doc) {
            const card = document.createElement("div");
            card.className = "doc-card" + (doc.expanded ? " expanded" : "");
            card.dataset.docId = doc.id;
            const head = document.createElement("div");
            head.className = "doc-header";
            head.innerHTML = `
      <button type="button" class="doc-toggle" aria-label="Pages" aria-expanded="${doc.expanded}" aria-controls="${doc.id}-pages" title="Expand or collapse pages">${doc.expanded ? "\u25BE" : "\u25B8"}</button>
      <span class="doc-handle" title="Drag to reorder PDF">&#8942;&#8942;</span>
      <span class="doc-info">
        <p class="doc-name">${escapeHtml(doc.name)}</p>
        <p class="doc-meta">${doc.pages.length} page${doc.pages.length !== 1 ? "s" : ""} &middot; ${formatBytes(doc.size)}</p>
      </span>
      ${moveButtons("PDF")}
      <button type="button" class="icon-btn doc-remove" data-action="remove-doc" aria-label="Remove PDF" title="Remove PDF">&times;</button>`;
            const body = document.createElement("div");
            body.className = "pages";
            body.id = `${doc.id}-pages`;
            body.hidden = !doc.expanded;
            const n = doc.pages.length;
            doc.pages.forEach((p, i) => {
              const windowed = isWindowIndex(i, n);
              body.appendChild(makePageCard(p, windowed, !!p.imgSrc));
            });
            card.appendChild(head);
            card.appendChild(body);
            head.querySelector(".doc-toggle").addEventListener("click", () => toggleDoc(card));
            docList.appendChild(card);
            if (doc.expanded) enablePageDrag(body);
            return card;
          }
          async function generateThumbs(card, doc) {
            const body = card.querySelector(".pages");
            const id = doc.id;
            const n = doc.pages.length;
            for (let i = 0; i < n; i++) {
              if (!isWindowIndex(i, n)) continue;
              const pc = body.children[i];
              if (!pc || !pc.classList.contains("page-loading")) continue;
              const p = doc.pages[i];
              try {
                const pg = await docMap[id].pdfjsDoc.getPage(p.pageIdx + 1);
                const vp = pg.getViewport({ scale: 0.5 });
                const canvas = document.createElement("canvas");
                canvas.width = vp.width;
                canvas.height = vp.height;
                await pg.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
                const url = canvas.toDataURL("image/jpeg", 0.8);
                p.imgSrc = url;
                pc.dataset.imgSrc = url;
                pc.classList.remove("page-loading");
                pc.classList.add("has-thumb");
                const img = pc.querySelector("img");
                if (img) img.src = url;
              } catch (e) {
              }
            }
          }
          function setEmptyState() {
            if (!documents.length) {
              docList.replaceChildren();
            }
          }
          function syncFromDOM() {
            const next = [];
            docList.querySelectorAll(":scope > .doc-card").forEach((card) => {
              const id = card.dataset.docId;
              const pages = [];
              card.querySelectorAll(".pages .page-card").forEach((pc) => {
                pages.push({
                  homeDocId: pc.dataset.homeDoc,
                  pageIdx: parseInt(pc.dataset.pageIdx, 10),
                  origNum: parseInt(pc.dataset.origNum, 10),
                  imgSrc: pc.dataset.imgSrc || null
                });
              });
              if (!pages.length) {
                card.remove();
                return;
              }
              next.push({ id, name: docMap[id].name, size: docMap[id].size, origCount: docMap[id].numPages, expanded: card.classList.contains("expanded"), pages });
            });
            documents = next;
            const retainedDocs = new Set(documents.flatMap((doc) => [doc.id, ...doc.pages.map((page) => page.homeDocId)]));
            for (const id of Object.keys(docMap)) {
              if (!retainedDocs.has(id)) delete docMap[id];
            }
            documents.forEach((d) => {
              const card = docList.querySelector(`.doc-card[data-doc-id="${d.id}"]`);
              if (card) {
                const meta = card.querySelector(".doc-meta");
                if (meta) meta.textContent = `${d.pages.length} page${d.pages.length !== 1 ? "s" : ""} \xB7 ${formatBytes(d.size)}`;
              }
            });
            syncControls();
            setEmptyState();
            syncMoveButtons();
          }
          function toggleDoc(card) {
            const id = card.dataset.docId;
            const doc = documents.find((d) => d.id === id);
            if (!doc) return;
            doc.expanded = !doc.expanded;
            card.classList.toggle("expanded", doc.expanded);
            const body = card.querySelector(".pages");
            body.hidden = !doc.expanded;
            const toggle = card.querySelector(".doc-toggle");
            toggle.textContent = doc.expanded ? "\u25BE" : "\u25B8";
            toggle.setAttribute("aria-expanded", String(doc.expanded));
            if (doc.expanded) {
              enablePageDrag(body);
            } else if (body._sortable) {
              body._sortable.destroy();
              body._sortable = null;
            }
          }
          function moveTarget(item, earlier) {
            const sibling = earlier ? item.previousElementSibling : item.nextElementSibling;
            if (sibling) return { container: item.parentElement, before: earlier ? sibling : sibling.nextElementSibling };
            if (!item.classList.contains("page-card")) return null;
            const doc = item.closest(".doc-card");
            const destination = earlier ? doc.previousElementSibling : doc.nextElementSibling;
            if (!destination) return null;
            const container = destination.querySelector(".pages");
            return {
              container,
              before: earlier ? container.lastElementChild : container.firstElementChild.nextElementSibling,
              destination
            };
          }
          function syncMoveButtons() {
            docList.querySelectorAll(".pdf-move").forEach((control) => {
              const item = control.closest(".page-card, .doc-card");
              const earlier = control.dataset.action === "move-earlier";
              control.setAttribute("aria-disabled", String(!moveTarget(item, earlier)));
            });
          }
          function moveItem(control) {
            const item = control.closest(".page-card, .doc-card");
            const target = moveTarget(item, control.dataset.action === "move-earlier");
            if (!target) return;
            const { container, before, destination } = target;
            if (destination && container.hidden) toggleDoc(destination);
            const preservesFocus = typeof container.moveBefore === "function";
            if (preservesFocus) container.moveBefore(item, before);
            else container.insertBefore(item, before);
            syncFromDOM();
            updateSizePreview();
            item.scrollIntoView({ block: "nearest", inline: "nearest" });
            control.focus({ preventScroll: true });
            const position = Array.from(container.children).indexOf(item) + 1;
            const label = item.classList.contains("page-card") ? `Page ${item.dataset.origNum} of ${docMap[item.dataset.homeDoc].name}` : docMap[item.dataset.docId].name;
            const destinationName = destination ? ` in ${docMap[destination.dataset.docId].name}` : "";
            const announcement = `${label} moved to position ${position} of ${container.children.length}${destinationName}.`;
            moveStatus.textContent = "";
            clearTimeout(moveAnnouncement);
            moveAnnouncement = setTimeout(() => {
              moveStatus.textContent = announcement;
            }, preservesFocus ? 0 : 500);
          }
          function updateSizePreview() {
            const el = document.getElementById("mrSizePreview");
            const originalTotal = documents.reduce((n, d) => n + d.origCount, 0);
            const multi = documents.length > 1;
            const deleted = totalPages() < originalTotal;
            if (!multi && !deleted) {
              el.hidden = true;
              return;
            }
            el.hidden = false;
            const bytes = documents.reduce((n, d) => n + d.size, 0);
            el.textContent = `Combined size: \u2248 ${formatBytes(bytes)}`;
          }
          docList.addEventListener("click", (e) => {
            const t = e.target.closest("[data-action]");
            if (!t || busy2) return;
            if (t.classList.contains("pdf-move")) {
              moveItem(t);
              return;
            }
            t.closest(t.dataset.action === "remove-doc" ? ".doc-card" : ".page-card").remove();
            syncFromDOM();
            updateSizePreview();
          });
          wireDropzone(document.getElementById("mrDropzone"), document.getElementById("mrFileInput"), document.getElementById("mrBrowseBtn"), async (files) => {
            if (busy2) return;
            const pdfFiles = Array.from(files).filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
            if (!pdfFiles.length) {
              showMrError("Choose a PDF file to merge or reorder.");
              return;
            }
            if (mrErr) mrErr.hidden = true;
            setBusy2(true);
            let completed = 0, added = 0;
            try {
              for (const file of pdfFiles) {
                setToolStatus("mr", `Reading ${file.name}\u2026 (${completed + 1}/${pdfFiles.length})`, { value: completed, max: pdfFiles.length });
                await yieldToBrowser();
                try {
                  const sizeErr = checkFileSize(file, MAX_MERGE_MB);
                  if (sizeErr) throw new Error(sizeErr);
                  const buf = await file.arrayBuffer();
                  const srcPdf = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
                  const pdfjsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
                  const id = "d" + Math.random().toString(36).slice(2);
                  docMap[id] = { srcPdf, pdfjsDoc, numPages: pdfjsDoc.numPages, name: file.name, size: file.size };
                  const pages = [];
                  for (let i = 1; i <= pdfjsDoc.numPages; i++) pages.push({ homeDocId: id, pageIdx: i - 1, origNum: i, imgSrc: null });
                  const docObj = { id, name: file.name, size: file.size, expanded: true, origCount: pdfjsDoc.numPages, pages };
                  documents.push(docObj);
                  const card = renderDoc(docObj);
                  await generateThumbs(card, docObj);
                  added++;
                } catch (e) {
                  showMrError(`Could not add ${file.name}: ${e.message || e}`);
                }
                completed++;
                setToolStatus("mr", `Reading PDFs\u2026 (${completed}/${pdfFiles.length})`, { value: completed, max: pdfFiles.length });
              }
              syncMoveButtons();
              updateSizePreview();
              if (added) setToolStatus("mr", `${added} PDF${added === 1 ? "" : "s"} Added${added < pdfFiles.length ? `; ${pdfFiles.length - added} Skipped` : ""}`, { state: "success" });
              else setToolStatus("mr");
            } finally {
              setBusy2(false);
            }
          });
          const mrMaxEl = document.querySelector("#mrMaxSize .upload-size");
          if (mrMaxEl) mrMaxEl.textContent = `${MAX_MERGE_MB} MB`;
          if (typeof Sortable !== "undefined") {
            new Sortable(docList, { group: "mr-docs", draggable: ".doc-card", handle: ".doc-handle", animation: 150, onEnd: syncFromDOM });
          }
          btn.addEventListener("click", async () => {
            if (busy2 || !totalPages()) return;
            if (mrErr) mrErr.hidden = true;
            const total = totalPages();
            let completed = 0;
            setBusy2(true);
            btn.textContent = "Merging\u2026";
            setToolStatus("mr", `Merging Pages\u2026 (0/${total})`, { value: 0, max: total });
            try {
              await yieldToBrowser();
              const out = await PDFLib.PDFDocument.create();
              for (const d of documents) {
                for (const p of d.pages) {
                  const src = docMap[p.homeDocId].srcPdf;
                  const [copied] = await out.copyPages(src, [p.pageIdx]);
                  out.addPage(copied);
                  completed++;
                  setToolStatus("mr", `Merging Pages\u2026 (${completed}/${total})`, { value: completed, max: total });
                  if (completed % 5 === 0) await yieldToBrowser();
                }
              }
              setToolStatus("mr", "Preparing Download\u2026");
              await yieldToBrowser();
              triggerDownload(new Blob([await out.save()], { type: "application/pdf" }), "merged.pdf");
              setToolStatus("mr", "Download Started", { state: "success" });
            } catch (e) {
              setToolStatus("mr");
              showMrError("Merge failed: " + e.message);
            } finally {
              setBusy2(false);
              btn.textContent = "Merge & Download";
            }
          });
          setEmptyState();
          syncControls();
        })();
      } catch (e) {
        console.error("Merge/Reorder failed to init", e);
        throw e;
      }
    }
  });

  // js/epub-library.js
  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve) => {
        try {
          const request = indexedDB.open("knickknacks-epub", 1);
          request.onupgradeneeded = () => request.result.createObjectStore("books", { keyPath: "id" });
          request.onsuccess = () => {
            request.result.onversionchange = () => request.result.close();
            resolve(request.result);
          };
          request.onerror = request.onblocked = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    }
    return databasePromise;
  }
  async function useStore(mode, action) {
    const database = await openDatabase();
    if (!database) return null;
    return new Promise((resolve) => {
      try {
        const transaction = database.transaction("books", mode);
        const request = action(transaction.objectStore("books"));
        transaction.oncomplete = () => resolve(request ? request.result : true);
        transaction.onerror = transaction.onabort = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }
  function loadBooks() {
    if (!loadedPromise) {
      loadedPromise = useStore("readonly", (store) => store.getAll()).then((saved) => {
        for (const entry of saved || []) books.set(entry.id, entry);
      });
    }
    return loadedPromise;
  }
  function sortedBooks() {
    return Array.from(books.values()).sort((a, b) => b.lastOpened - a.lastOpened);
  }
  async function getRecentBooks() {
    await loadBooks();
    return sortedBooks().map(({ file, ...metadata }) => metadata);
  }
  async function getRecentBook(id) {
    await loadBooks();
    return books.get(id);
  }
  async function rememberBook(entry) {
    await loadBooks();
    const record = { ...entry, lastOpened: Date.now() };
    books.set(record.id, record);
    const expired = sortedBooks().slice(MAX_RECENT_BOOKS);
    expired.forEach((item) => books.delete(item.id));
    await useStore("readwrite", (store) => {
      store.put(record);
      expired.forEach((item) => store.delete(item.id));
    });
  }
  async function forgetBook(id) {
    await loadBooks();
    books.delete(id);
    await useStore("readwrite", (store) => store.delete(id));
  }
  var MAX_RECENT_BOOKS, books, databasePromise, loadedPromise;
  var init_epub_library = __esm({
    "js/epub-library.js"() {
      MAX_RECENT_BOOKS = 10;
      books = /* @__PURE__ */ new Map();
    }
  });

  // js/epub.js
  var epub_exports = {};
  function showError(message = "") {
    error.textContent = message;
    error.hidden = !message;
  }
  function updateControls() {
    const controlsBusy = busy && !pageTurning;
    for (const chapter of chapters.querySelectorAll("button")) chapter.disabled = controlsBusy || !rendition;
    fontFamily.disabled = controlsBusy || !rendition;
    theme.disabled = controlsBusy || !rendition;
    textWidth.disabled = controlsBusy || !rendition || layout !== "scroll";
    alignment.disabled = controlsBusy || !rendition;
    close.disabled = controlsBusy;
    bookmarkButton.disabled = controlsBusy || !rendition || !location2?.start?.cfi;
    updateBookmarkState();
    layoutButton.disabled = controlsBusy || !rendition;
    const labels = { scroll: "Continuous scroll", single: "One page", spread: "Two pages" };
    const next = { scroll: "single", single: "spread", spread: "scroll" };
    const layoutLabel = "Layout: " + labels[layout] + ". Switch to " + labels[next[layout]].toLowerCase();
    layoutButton.setAttribute("aria-label", layoutLabel);
    layoutButton.title = layoutLabel;
    layoutButton.querySelectorAll("[data-layout-icon]").forEach((icon) => {
      icon.toggleAttribute("hidden", icon.dataset.layoutIcon !== layout);
    });
    smaller.disabled = controlsBusy || !rendition || fontSize <= 80;
    larger.disabled = controlsBusy || !rendition || fontSize >= 200;
    recentList.querySelectorAll("button").forEach((button) => {
      button.disabled = controlsBusy;
    });
  }
  async function refreshRecentBooks() {
    const entries = await getRecentBooks();
    recentList.replaceChildren();
    for (const entry of entries) {
      const row = document.createElement("li");
      row.className = "epub-recent";
      const open = document.createElement("button");
      open.type = "button";
      open.className = "epub-recent-open";
      open.dataset.openBook = entry.id;
      const title = document.createElement("span");
      title.className = "epub-recent-title";
      title.textContent = entry.title;
      const author = document.createElement("span");
      author.className = "epub-recent-author";
      author.textContent = entry.author || entry.filename;
      open.append(title, author);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "epub-recent-remove";
      remove.dataset.removeBook = entry.id;
      remove.textContent = "\xD7";
      remove.title = "Remove from recent books";
      remove.setAttribute("aria-label", `Remove ${entry.title} from recent books`);
      row.append(open, remove);
      recentList.appendChild(row);
    }
    recents.hidden = !reader.hidden || entries.length === 0;
    updateControls();
  }
  function setBusy(value) {
    busy = value;
    setFileToolBusy("epub", value);
    viewport.setAttribute("aria-busy", String(value));
    if (!value) {
      syncLocation();
      if (rendition?.manager) rendition.manager.ignore = false;
    }
    updateControls();
    if (!value && !queuedPageTurns.length) flushReaderResize();
  }
  function focusViewport() {
    viewport.classList.add("programmatic-focus");
    viewport.focus({ preventScroll: true });
  }
  function syncLocation() {
    if (!book || !rendition?.manager?.isRendered()) return;
    const currentLocation = rendition.currentLocation();
    if (currentLocation?.start) updateLocation(book, currentLocation);
  }
  function readingSections(currentBook) {
    return currentBook.spine.spineItems.filter((section) => section.linear !== false && section.linear !== "no");
  }
  function resetBook() {
    searchGeneration++;
    chapterIndexes = /* @__PURE__ */ new Map();
    searchInput.value = "";
    searchResults.replaceChildren();
    searchStatus.textContent = "";
    bookmarks = [];
    bookmarkList.replaceChildren();
    bookmarkSection.hidden = true;
    bookmarkNotice.hidden = true;
    options.close();
    appearance.open = false;
    toolbar.classList.remove("is-hidden");
    pageSlide?.cancel();
    queuedPageTurns.length = 0;
    const oldBook = book;
    book = null;
    rendition = null;
    location2 = null;
    positionKey = "";
    stableCfi = "";
    resizeAnchor = "";
    pendingResize = null;
    resizing = false;
    fontData = /* @__PURE__ */ new WeakMap();
    if (oldBook) oldBook.destroy();
    viewport.replaceChildren();
    chapters.replaceChildren();
    progress.textContent = "";
    reader.hidden = true;
    dropzone.hidden = false;
    recents.hidden = recentList.children.length === 0;
  }
  async function withTimeout(promise, message) {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((resolve, reject) => {
          timer = setTimeout(() => reject(new Error(message)), 3e4);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  function readingPalette() {
    const root = document.documentElement;
    const scheme = theme.value === "auto" ? root.dataset.theme : theme.value;
    if (theme.value !== "auto" && scheme !== "dark") return PALETTES[scheme];
    const styles = getComputedStyle(root);
    if (scheme === "dark") {
      const ink = styles.getPropertyValue("--dark-text").trim();
      return { paper: styles.getPropertyValue("--dark-bg").trim(), ink, link: ink, scheme };
    }
    return {
      paper: styles.getPropertyValue("--surface").trim(),
      ink: styles.getPropertyValue("--text").trim(),
      link: styles.getPropertyValue("--accent").trim(),
      scheme
    };
  }
  function contentFonts(contents) {
    const doc = contents.document;
    if (!fontData.has(doc)) {
      const elements = [doc.body, ...doc.body.querySelectorAll("*")].filter((element) => element.namespaceURI === "http://www.w3.org/1999/xhtml" && !element.matches("script, style, link, meta"));
      const normalize = 18 / (parseFloat(contents.window.getComputedStyle(doc.body).fontSize) || 16);
      const sizes = elements.map((element) => {
        const styles = contents.window.getComputedStyle(element);
        const size = parseFloat(styles.fontSize) || 16;
        const lineHeight = parseFloat(styles.lineHeight) || size * (element.matches("h1, h2, h3, h4, h5, h6") ? 1.25 : 1.65);
        return { element, size: size * normalize, lineHeight: lineHeight * normalize, family: styles.fontFamily, indent: styles.textIndent };
      });
      fontData.set(doc, sizes);
    }
    return fontData.get(doc);
  }
  function scaleContents(contents) {
    for (const { element, size, lineHeight, family } of contentFonts(contents)) {
      element.style.setProperty("font-size", `${size * fontSize / 100}px`, "important");
      element.style.setProperty("line-height", `${lineHeight * fontSize / 100}px`, "important");
      element.style.setProperty("font-family", FONT_FAMILIES[fontFamily.value] || family, "important");
    }
  }
  function styleContents(contents) {
    const palette = readingPalette();
    const doc = contents.document;
    const availableWidth = rendition.manager.viewSettings.width || viewport.clientWidth;
    for (const { element, indent } of contentFonts(contents)) {
      element.style.setProperty("color", element.localName === "a" ? palette.link : "inherit", "important");
      if (element.localName === "a" && element.hasAttribute("href")) {
        element.style.setProperty("text-decoration-line", "underline", "important");
      }
      element.style.setProperty("background-color", "transparent", "important");
      if (element.matches("body, p, li, blockquote, div, section, article, td")) {
        element.style.setProperty("text-align", alignment.value, "important");
        element.style.setProperty("text-align-last", alignment.value === "left" ? "left" : "auto", "important");
        element.style.setProperty("text-indent", alignment.value === "left" ? "0" : indent, "important");
      }
    }
    doc.documentElement.style.setProperty("background-color", palette.paper, "important");
    doc.documentElement.style.setProperty("color-scheme", palette.scheme);
    doc.body.style.setProperty("color", palette.ink, "important");
    doc.body.style.setProperty("background-color", palette.paper, "important");
    contents.addStylesheetRules({
      body: {
        "max-width": "none !important",
        // EPUB.js initially measures a zero-width iframe. A concrete text width prevents
        // a huge temporary height and the resulting scroll jumps when its iframe expands.
        ...reader.dataset.layout === "scroll" && {
          width: `${availableWidth * Number(textWidth.value) / 100}px !important`,
          margin: "0 auto !important",
          padding: "24px clamp(16px, 4vw, 40px) !important"
        },
        "box-sizing": "border-box !important",
        "overflow-wrap": "anywhere"
      },
      "img, svg, video": { "max-width": "100% !important", "object-fit": "contain" },
      pre: { "white-space": "pre-wrap !important" }
    }, "knickknacks-reader");
  }
  function applyTheme() {
    const palette = readingPalette();
    viewport.style.setProperty("--epub-paper", palette.paper);
    reader.style.setProperty("--epub-paper", palette.paper);
    reader.style.setProperty("--epub-ink", palette.ink);
    viewport.style.setProperty("color-scheme", palette.scheme);
    if (rendition) rendition.getContents().forEach(styleContents);
  }
  function populateChapters(currentBook, navigation) {
    function appendChapter(href, label, depth) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.href = href;
      button.textContent = label;
      button.style.setProperty("--chapter-depth", String(Math.min(depth, 6)));
      item.append(button);
      chapters.append(item);
    }
    function addItems(items, depth) {
      for (const item of items) {
        if (item.href && currentBook.spine.get(item.href)) appendChapter(item.href, item.label.trim() || "Untitled chapter", depth);
        if (item.subitems?.length) addItems(item.subitems, depth + 1);
      }
    }
    addItems(navigation.toc || [], 0);
    if (!chapters.children.length) {
      readingSections(currentBook).forEach((section, index) => appendChapter(section.href, "Section " + (index + 1), 0));
    }
  }
  function currentChapter() {
    return chapters.querySelector("[aria-current]");
  }
  function updateLocation(currentBook, currentLocation) {
    if (book !== currentBook || !currentLocation?.start) return;
    location2 = currentLocation;
    const href = location2.start.href.split("#")[0];
    const previous = currentChapter();
    const entries = Array.from(chapters.querySelectorAll("button")).filter((button) => button.dataset.href.split("#")[0] === href);
    const view = entries.length > 1 && rendition.views().all().find((item) => item.section.index === location2.start.index);
    const compare = view?.contents && new window.ePub.CFI();
    const current = compare ? entries.findLast((button) => {
      const fragment = button.dataset.href.split("#")[1];
      if (!fragment) return true;
      const target = view.contents.document.getElementById(fragment);
      return target && compare.compare(view.contents.cfiFromNode(target), location2.start.cfi) <= 0;
    }) || entries[0] : entries[0];
    if (current !== previous) {
      previous?.removeAttribute("aria-current");
      current?.setAttribute("aria-current", "location");
    }
    const sections = readingSections(currentBook);
    const index = sections.findIndex((section) => section.index === location2.start.index);
    progress.textContent = index >= 0 ? `Chapter ${index + 1} of ${sections.length}` : "Book";
    updateControls();
    if (!busy) {
      stableCfi = location2.start.cfi;
      try {
        localStorage.setItem(positionKey, location2.start.cfi);
      } catch (e) {
      }
    }
  }
  function createDisplayFailure() {
    if (typeof Promise.withResolvers === "function") return Promise.withResolvers();
    const deferred = {};
    deferred.promise = new Promise((_, reject) => {
      deferred.reject = reject;
    });
    return deferred;
  }
  async function display(target) {
    const current = rendition;
    const { promise: failed, reject: rejectDisplay } = createDisplayFailure();
    current.on("displayError", rejectDisplay);
    try {
      const rendered = (async () => {
        await current.display(target);
        await new Promise((resolve) => requestAnimationFrame(resolve));
        current.views().all().forEach((view) => {
          if (view.contents) view.expand();
        });
        await settleLayout(current);
        if (reader.dataset.layout !== "scroll") {
          if (target) await current.display(target);
          return;
        }
        if (target) await current.display(target);
        await settleLayout(current);
        alignReadingTarget(current, target);
        await current.manager.fill();
        await settleLayout(current);
        alignReadingTarget(current, target);
        await new Promise((resolve) => requestAnimationFrame(resolve));
      })();
      await withTimeout(Promise.race([rendered, failed]), "This part of the book could not be displayed. Try reopening the file.");
    } finally {
      current.off("displayError", rejectDisplay);
    }
  }
  function alignReadingTarget(current, target) {
    if (!target) return;
    const section = current.book.spine.get(target);
    const view = current.views().all().find((item) => item.section === section && item.contents);
    if (!view) return;
    const offset = view.contents.locationOf(target);
    current.manager.container.scrollTop = Math.max(0, view.element.offsetTop + offset.top - 64);
  }
  async function settleLayout(current) {
    await Promise.all(current.getContents().map((contents) => contents.document.fonts?.ready));
    let previous = "", stable = 0;
    for (let frame = 0; frame < 30 && stable < 3; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const scroller = current.manager.container;
      const size = `${scroller.scrollHeight}:${scroller.scrollTop}`;
      stable = size === previous ? stable + 1 : 0;
      previous = size;
    }
  }
  function createReadingRendition(currentBook) {
    lastWidth = viewport.clientWidth;
    lastHeight = viewport.clientHeight;
    const paged = layout !== "scroll";
    const metadata = currentBook.packaging.metadata;
    reader.dataset.layout = layout;
    hint.textContent = paged ? "Click either side or use the arrow keys to turn pages. Click the center to toggle the toolbar." : "Scroll to read. Click the center to toggle the toolbar.";
    rendition = currentBook.renderTo(viewport, {
      width: lastWidth,
      height: lastHeight,
      spread: layout === "spread" ? "both" : "none",
      minSpreadWidth: 680,
      manager: paged ? "default" : "continuous",
      flow: paged ? "paginated" : "scrolled-continuous",
      gap: paged ? void 0 : 0,
      allowScriptedContent: false,
      allowPopups: false
    });
    rendition.hooks.content.register((contents) => {
      if (book !== currentBook) return;
      contentFonts(contents);
      styleContents(contents);
      scaleContents(contents);
    });
    if (!paged) rendition.on("started", () => {
      const manager = rendition.manager;
      const moveTo = manager.moveTo.bind(manager);
      manager.moveTo = (offset) => {
        const bounds = manager.container.getBoundingClientRect();
        moveTo({ top: offset.top - bounds.top, left: offset.left - bounds.left });
      };
    });
    if (!paged) rendition.on("attached", () => {
      const manager = rendition.manager;
      manager.container.addEventListener("scroll", () => {
        if (book === currentBook && !busy) manager.ignore = false;
      }, { capture: true, passive: true });
    });
    applyTheme();
    rendition.on("relocated", (currentLocation) => updateLocation(currentBook, currentLocation));
    rendition.on("keydown", handleKeydown);
    rendition.on("click", handlePageClick);
    rendition.on("rendered", (section, view) => {
      view.iframe?.setAttribute("title", metadata.title || "EPUB book");
      if (!paged && section.index === readingSections(currentBook).at(-1)?.index) view.element.classList.add("epub-final-section");
    });
  }
  async function openBook(file) {
    if (busy) return;
    showError();
    if (getExt(file.name) !== "epub" && file.type !== "application/epub+zip") {
      showError("Choose an EPUB (.epub) file to read.");
      return;
    }
    const sizeError = checkFileSize(file, MAX_EPUB_MB);
    if (sizeError) {
      showError(sizeError);
      return;
    }
    resetBook();
    setBusy(true);
    setToolStatus("epub", `Opening ${file.name}\u2026`);
    try {
      const data = await file.arrayBuffer();
      const currentBook = window.ePub({ replacements: "blobUrl" });
      book = currentBook;
      await withTimeout((async () => {
        await currentBook.open(data, "binary");
        await currentBook.opened;
        await currentBook.loaded.navigation;
      })(), "This EPUB could not be opened. Try another file.");
      if (!readingSections(currentBook).length) {
        throw new Error("This EPUB has no readable sections.");
      }
      const metadata = currentBook.packaging.metadata;
      document.getElementById("epubTitle").textContent = metadata.title || file.name.replace(/\.epub$/i, "");
      document.getElementById("epubAuthor").textContent = metadata.creator || "";
      positionKey = `knickknacks-epub-position:${metadata.identifier || file.name}:${file.size}`;
      loadBookmarks();
      let savedPosition = null;
      try {
        savedPosition = localStorage.getItem(positionKey);
      } catch (e) {
      }
      populateChapters(currentBook, currentBook.navigation);
      dropzone.hidden = true;
      recents.hidden = true;
      setToolStatus("epub");
      reader.hidden = false;
      createReadingRendition(currentBook);
      try {
        await display(savedPosition || void 0);
      } catch (e) {
        if (!savedPosition) throw e;
        await display();
      }
      await rememberBook({
        id: positionKey,
        title: document.getElementById("epubTitle").textContent,
        author: metadata.creator || "",
        filename: file.name,
        file
      });
      await refreshRecentBooks();
      setToolStatus("epub");
      if (!tab.hidden) focusViewport();
    } catch (e) {
      resetBook();
      setToolStatus("epub");
      showError(`Could not read this EPUB. The file may be damaged or DRM-protected. ${e.message || ""}`.trim());
    } finally {
      setBusy(false);
    }
  }
  async function navigate(action, { pageTurn = false } = {}) {
    if (busy || !rendition) return;
    showError();
    pageSlide?.cancel();
    pageTurning = pageTurn;
    if (pageTurn) busy = true;
    else setBusy(true);
    try {
      await withTimeout(action(), "This page could not be loaded. Try reopening the file.");
    } catch (e) {
      showError(`Could not move to this part of the book. ${e.message || ""}`.trim());
    } finally {
      pageTurning = false;
      setBusy(false);
      if (queuedPageTurns.length) turnPage(queuedPageTurns.shift());
    }
  }
  function handleKeydown(event) {
    if (event.key === "Tab") viewport.classList.remove("programmatic-focus");
    if (options.open && event.key === "Escape" && !event.defaultPrevented) {
      options.close();
      return;
    }
    if (appearance.open && event.key === "Escape") {
      appearance.open = false;
      appearance.querySelector("summary").focus();
      return;
    }
    if (tab.hidden || reader.hidden || options.open || appearance.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.target.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    if (event.key === " " && event.target.closest?.("button, a")) return;
    if (reader.dataset.layout !== "scroll") {
      const direction = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1, " ": event.shiftKey ? -1 : 1 }[event.key];
      if (direction) {
        event.preventDefault();
        turnPage(direction);
      }
      return;
    }
    const scroller = viewport.querySelector(".epub-container");
    if (!scroller) return;
    const distance = {
      ArrowLeft: -scroller.clientHeight * 0.9,
      ArrowRight: scroller.clientHeight * 0.9,
      ArrowDown: 64,
      ArrowUp: -64,
      PageDown: scroller.clientHeight * 0.9,
      PageUp: -scroller.clientHeight * 0.9,
      " ": scroller.clientHeight * 0.9 * (event.shiftKey ? -1 : 1)
    }[event.key];
    if (distance === void 0) return;
    event.preventDefault();
    scroller.scrollBy({ top: distance });
  }
  function turnPage(direction) {
    if (pageTurning) {
      queuedPageTurns.push(direction);
      return;
    }
    if (!rendition || busy) return;
    const rtl = book.packaging.metadata.direction === "rtl";
    const forward = direction * (rtl ? -1 : 1) > 0;
    navigate(async () => {
      const current = rendition;
      const container = current.manager.container;
      const previousOffset = container.scrollLeft;
      const previousView = current.views().first();
      await (forward ? current.next() : current.prev());
      if (rendition !== current || reducedMotion.matches || queuedPageTurns.length) return;
      const nextView = current.views().first();
      const distance = previousView === nextView ? container.scrollLeft - previousOffset : direction * container.clientWidth;
      if (!distance || !nextView?.element) return;
      pageSlide?.cancel();
      pageSlide = nextView.element.animate(
        [{ transform: "translateX(" + distance + "px)" }, { transform: "translateX(0)" }],
        { duration: 390, easing: "cubic-bezier(.32, .1, .25, 1)" }
      );
    }, { pageTurn: true });
  }
  function handlePageClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (options.open || appearance.open) {
      options.close();
      appearance.open = false;
      focusViewport();
      return;
    }
    if (event.target.closest?.("a, button, input, select, textarea") || event.view?.getSelection()?.toString()) return;
    const frameLeft = event.view?.frameElement?.getBoundingClientRect().left || 0;
    const bounds = viewport.getBoundingClientRect();
    const horizontal = (event.clientX + frameLeft - bounds.left) / bounds.width;
    if (horizontal >= 0.37 && horizontal <= 0.63) {
      if (toolbar.classList.toggle("is-hidden")) focusViewport();
      return;
    }
    if (reader.dataset.layout !== "scroll") turnPage(horizontal < 0.5 ? -1 : 1);
  }
  function changeFont(amount) {
    if (busy || !rendition) return;
    fontSize = Math.max(80, Math.min(200, fontSize + amount));
    fontOutput.textContent = `${fontSize}%`;
    try {
      localStorage.setItem(FONT_KEY, String(fontSize));
    } catch (e) {
    }
    reflowText();
  }
  function reflowText() {
    const target = location2?.start.cfi;
    navigate(async () => {
      rendition.getContents().forEach((contents) => {
        styleContents(contents);
        scaleContents(contents);
      });
      rendition.views().all().forEach((view) => {
        if (view.contents) view.expand();
      });
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await display(target);
    });
  }
  async function changeLayout(nextLayout) {
    if (busy || !rendition || nextLayout === layout) return;
    const target = stableCfi || location2?.start.cfi;
    const previous = layout;
    layout = nextLayout;
    pendingResize = null;
    resizeAnchor = "";
    await navigate(async () => {
      rendition.destroy();
      try {
        createReadingRendition(book);
        await display(target);
      } catch (error2) {
        rendition?.destroy();
        layout = previous;
        createReadingRendition(book);
        await display(target);
        throw error2;
      }
      try {
        localStorage.setItem(LAYOUT_KEY, layout);
      } catch (e) {
      }
    });
    focusViewport();
  }
  function openOptions(trigger, panel) {
    appearance.open = false;
    if (options.open && options.dataset.panel === panel) {
      options.close();
      return;
    }
    if (options.open && options.dataset.panel === "search") searchGeneration++;
    options.dataset.panel = panel;
    optionsTitle.textContent = panel === "contents" ? "Table of contents" : "Search";
    searchPanel.hidden = panel !== "search";
    contentsToggle.setAttribute("aria-expanded", String(panel === "contents"));
    searchToggle.setAttribute("aria-expanded", String(panel === "search"));
    if (!options.open) {
      trigger.focus({ preventScroll: true });
      options.show();
    }
    if (panel === "contents") {
      const chapter = currentChapter() || chapters.querySelector("button");
      if (chapter) {
        chapter.focus({ preventScroll: true });
        const item = chapter.parentElement;
        chapters.scrollTop = item.offsetTop + (item.offsetHeight - chapters.clientHeight) / 2;
      }
    }
    if (panel === "search") searchInput.focus({ preventScroll: true });
  }
  function bookmarkPrefix() {
    return "knickknacks-epub-bookmark:" + encodeURIComponent(positionKey) + ":";
  }
  function bookmarkKey(cfi) {
    return bookmarkPrefix() + encodeURIComponent(cfi);
  }
  function activeBookmark() {
    if (!location2?.start?.cfi || !location2?.end?.cfi || !window.ePub?.CFI) return null;
    const compare = new window.ePub.CFI();
    return bookmarks.find((item) => {
      try {
        return compare.compare(location2.start.cfi, item.cfi) <= 0 && compare.compare(item.cfi, location2.end.cfi) <= 0;
      } catch (error2) {
        return false;
      }
    }) || null;
  }
  function updateBookmarkState() {
    const marked = Boolean(activeBookmark());
    bookmarkButton.setAttribute("aria-pressed", String(marked));
    const title = marked ? "Remove bookmark" : "Bookmark this page";
    bookmarkButton.title = title;
  }
  function renderBookmarks() {
    bookmarkList.replaceChildren();
    bookmarkSection.hidden = bookmarks.length === 0;
    for (const item of bookmarks) {
      const row = document.createElement("li");
      const open = document.createElement("button");
      const chapter = document.createElement("span");
      const excerpt = document.createElement("span");
      const remove = document.createElement("button");
      open.type = remove.type = "button";
      open.className = "epub-bookmark-open";
      open.dataset.bookmarkAction = "open";
      open.dataset.cfi = item.cfi;
      chapter.textContent = item.chapter || "Book";
      excerpt.textContent = item.excerpt || "Saved place";
      open.append(chapter, excerpt);
      remove.className = "epub-bookmark-remove";
      remove.dataset.bookmarkAction = "remove";
      remove.dataset.cfi = item.cfi;
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove bookmark: " + (item.chapter || "Book") + (item.excerpt ? ", " + item.excerpt : ""));
      row.append(open, remove);
      bookmarkList.append(row);
    }
  }
  function loadBookmarks() {
    if (!positionKey) return;
    const prefix = bookmarkPrefix();
    const found = /* @__PURE__ */ new Map();
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (!key?.startsWith(prefix) || sessionRemovedBookmarks.has(key)) continue;
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (typeof item?.cfi !== "string" || !item.cfi.startsWith("epubcfi(")) continue;
          const parsed = new window.ePub.CFI(item.cfi);
          if (!parsed.path?.steps || !Number.isFinite(parsed.spinePos)) continue;
          found.set(item.cfi, item);
        } catch (error2) {
        }
      }
    } catch (error2) {
    }
    for (const [key, item] of sessionBookmarks) {
      if (key.startsWith(prefix) && !sessionRemovedBookmarks.has(key)) found.set(item.cfi, item);
    }
    const compare = new window.ePub.CFI();
    bookmarks = Array.from(found.values()).sort((a, b) => compare.compare(a.cfi, b.cfi));
    renderBookmarks();
    updateBookmarkState();
  }
  function removeBookmark(item) {
    const key = bookmarkKey(item.cfi);
    sessionBookmarks.delete(key);
    try {
      localStorage.removeItem(key);
      sessionRemovedBookmarks.delete(key);
    } catch (error2) {
      sessionRemovedBookmarks.add(key);
      bookmarkNotice.textContent = "Bookmark removed for this session.";
      bookmarkNotice.hidden = false;
    }
    loadBookmarks();
  }
  function bookmarkExcerpt(cfi) {
    const view = rendition.views().all().find((item) => item.section.index === location2.start.index);
    if (!view?.contents) return "";
    try {
      const range = view.contents.range(cfi);
      const node = range.startContainer;
      const text = node.nodeType === Node.TEXT_NODE ? node.textContent.slice(range.startOffset) : node.textContent;
      return text.replace(/\s+/g, " ").trim().slice(0, 120);
    } catch (error2) {
      return "";
    }
  }
  function toggleBookmark() {
    if (busy || !rendition || !positionKey) return;
    syncLocation();
    if (!location2?.start?.cfi) return;
    const existing = activeBookmark();
    if (existing) {
      removeBookmark(existing);
      return;
    }
    const item = {
      cfi: location2.start.cfi,
      chapter: currentChapter()?.textContent || progress.textContent || "Book",
      excerpt: bookmarkExcerpt(location2.start.cfi)
    };
    const key = bookmarkKey(item.cfi);
    sessionRemovedBookmarks.delete(key);
    try {
      localStorage.setItem(key, JSON.stringify(item));
      sessionBookmarks.delete(key);
      bookmarkNotice.hidden = true;
    } catch (error2) {
      sessionBookmarks.set(key, item);
      bookmarkNotice.textContent = "Bookmark saved for this session only.";
      bookmarkNotice.hidden = false;
    }
    loadBookmarks();
  }
  function queueReaderResize(width, height) {
    if (!rendition?.manager?.isRendered() || width <= 0 || height <= 0) return;
    if (width === lastWidth && height === lastHeight) {
      pendingResize = null;
      return;
    }
    pendingResize = { width, height };
    if (!resizeAnchor) resizeAnchor = stableCfi || location2?.start.cfi;
    flushReaderResize();
  }
  function flushReaderResize() {
    if (!pendingResize || busy || resizing || !rendition) return;
    const currentBook = book;
    const { width, height } = pendingResize;
    const target = resizeAnchor;
    pendingResize = null;
    lastWidth = width;
    lastHeight = height;
    resizing = true;
    navigate(async () => {
      rendition.resize(width, height, target);
      await display(target);
    }).then(() => {
      if (book !== currentBook) return;
      resizing = false;
      if (pendingResize) flushReaderResize();
      else resizeAnchor = "";
    });
  }
  var tab, dropzone, reader, viewport, error, chapters, fontFamily, theme, textWidth, widthOutput, alignment, close, layoutButton, appearance, searchToggle, searchPanel, searchForm, searchInput, searchStatus, searchResults, toolbar, contentsToggle, bookmarkButton, bookmarkNotice, bookmarkSection, bookmarkList, optionsTitle, layout, pageTurning, queuedPageTurns, hint, smaller, larger, fontOutput, progress, options, optionsClose, recents, recentList, FONT_KEY, FONT_FAMILY_KEY, THEME_KEY, WIDTH_KEY, reducedMotion, pageSlide, LAYOUT_KEY, ALIGNMENT_KEY, FONT_FAMILIES, PALETTES, MAX_EPUB_MB, book, rendition, location2, positionKey, busy, bookmarks, sessionBookmarks, sessionRemovedBookmarks, chapterIndexes, searchGeneration, fontData, stableCfi, resizeAnchor, pendingResize, resizing, fontSize, lastWidth, lastHeight;
  var init_epub = __esm({
    "js/epub.js"() {
      init_util();
      init_epub_library();
      tab = document.getElementById("tab-epub");
      dropzone = document.getElementById("epubDropzone");
      reader = document.getElementById("epubReader");
      viewport = document.getElementById("epubViewport");
      error = document.getElementById("epubError");
      chapters = document.getElementById("epubChapters");
      fontFamily = document.getElementById("epubFontFamily");
      theme = document.getElementById("epubTheme");
      textWidth = document.getElementById("epubTextWidth");
      widthOutput = document.getElementById("epubTextWidthValue");
      alignment = document.getElementById("epubAlignment");
      close = document.getElementById("epubCloseBtn");
      layoutButton = document.getElementById("epubLayoutBtn");
      appearance = document.getElementById("epubAppearance");
      searchToggle = document.getElementById("epubSearchBtn");
      searchPanel = document.querySelector(".epub-search-panel");
      searchForm = document.getElementById("epubSearchForm");
      searchInput = document.getElementById("epubSearchInput");
      searchStatus = document.getElementById("epubSearchStatus");
      searchResults = document.getElementById("epubSearchResults");
      toolbar = document.querySelector(".epub-toolbar");
      contentsToggle = document.getElementById("epubContentsBtn");
      bookmarkButton = document.getElementById("epubBookmarkBtn");
      bookmarkNotice = document.getElementById("epubBookmarkNotice");
      bookmarkSection = document.getElementById("epubBookmarks");
      bookmarkList = document.getElementById("epubBookmarkList");
      optionsTitle = document.getElementById("epubOptionsTitle");
      layout = "scroll";
      pageTurning = false;
      queuedPageTurns = [];
      hint = document.getElementById("epubHint");
      smaller = document.getElementById("epubFontDown");
      larger = document.getElementById("epubFontUp");
      fontOutput = document.getElementById("epubFontSize");
      progress = document.getElementById("epubProgress");
      options = document.getElementById("epubSettings");
      optionsClose = document.getElementById("epubOptionsClose");
      recents = document.getElementById("epubRecents");
      recentList = document.getElementById("epubRecentList");
      FONT_KEY = "knickknacks-epub-font-size";
      FONT_FAMILY_KEY = "knickknacks-epub-font-family";
      THEME_KEY = "knickknacks-epub-theme";
      WIDTH_KEY = "knickknacks-epub-text-width";
      reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
      LAYOUT_KEY = "knickknacks-epub-layout";
      ALIGNMENT_KEY = "knickknacks-epub-alignment";
      FONT_FAMILIES = {
        book: "",
        georgia: 'Georgia, "Times New Roman", serif',
        palatino: '"Palatino Linotype", Palatino, "Book Antiqua", serif',
        sans: "Arial, Helvetica, sans-serif",
        mono: '"Courier New", Courier, monospace'
      };
      PALETTES = {
        light: { paper: "#FFFFFF", ink: "#262626", link: "#1B5A85", scheme: "light" },
        "black-gray": { paper: "#000000", ink: "#B3B3B3", link: "#82C9FF", scheme: "dark" },
        "black-white": { paper: "#000000", ink: "#FFFFFF", link: "#82C9FF", scheme: "dark" },
        sepia: { paper: "#F4ECD8", ink: "#4A3B2B", link: "#875020", scheme: "light" }
      };
      MAX_EPUB_MB = 50;
      book = null;
      rendition = null;
      location2 = null;
      positionKey = "";
      busy = false;
      bookmarks = [];
      sessionBookmarks = /* @__PURE__ */ new Map();
      sessionRemovedBookmarks = /* @__PURE__ */ new Set();
      chapterIndexes = /* @__PURE__ */ new Map();
      searchGeneration = 0;
      fontData = /* @__PURE__ */ new WeakMap();
      stableCfi = "";
      resizeAnchor = "";
      pendingResize = null;
      resizing = false;
      fontSize = 100;
      try {
        const saved = Number(localStorage.getItem(FONT_KEY));
        if (saved >= 80 && saved <= 200) fontSize = saved;
        const savedFont = localStorage.getItem(FONT_FAMILY_KEY);
        if (Object.hasOwn(FONT_FAMILIES, savedFont)) fontFamily.value = savedFont;
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === "auto" || savedTheme === "dark" || Object.hasOwn(PALETTES, savedTheme)) theme.value = savedTheme;
        const savedWidth = Number(localStorage.getItem(WIDTH_KEY));
        if (savedWidth >= 40 && savedWidth <= 100) textWidth.value = String(savedWidth);
        const savedLayout = localStorage.getItem(LAYOUT_KEY);
        if (savedLayout === "single" || savedLayout === "spread") layout = savedLayout;
        const savedAlignment = localStorage.getItem(ALIGNMENT_KEY);
        if (savedAlignment === "left" || savedAlignment === "justify") alignment.value = savedAlignment;
      } catch (e) {
      }
      fontOutput.textContent = `${fontSize}%`;
      widthOutput.textContent = `${textWidth.value}%`;
      wireDropzone(dropzone, document.getElementById("epubFileInput"), document.getElementById("epubBrowseBtn"), (files) => openBook(files[0]));
      chapters.addEventListener("click", (event) => {
        const chapter = event.target.closest("button[data-href]");
        if (!chapter || busy) return;
        const target = chapter.dataset.href;
        options.close();
        focusViewport();
        navigate(() => display(target));
      });
      fontFamily.addEventListener("change", () => {
        try {
          localStorage.setItem(FONT_FAMILY_KEY, fontFamily.value);
        } catch (e) {
        }
        reflowText();
      });
      theme.addEventListener("change", () => {
        try {
          localStorage.setItem(THEME_KEY, theme.value);
        } catch (e) {
        }
        applyTheme();
      });
      textWidth.addEventListener("input", () => {
        widthOutput.textContent = `${textWidth.value}%`;
      });
      textWidth.addEventListener("change", () => {
        try {
          localStorage.setItem(WIDTH_KEY, textWidth.value);
        } catch (e) {
        }
        reflowText();
      });
      alignment.addEventListener("change", () => {
        try {
          localStorage.setItem(ALIGNMENT_KEY, alignment.value);
        } catch (e) {
        }
        reflowText();
      });
      smaller.addEventListener("click", () => changeFont(-10));
      larger.addEventListener("click", () => changeFont(10));
      layoutButton.addEventListener("click", () => {
        const next = { scroll: "single", single: "spread", spread: "scroll" };
        changeLayout(next[layout]);
      });
      contentsToggle.addEventListener("click", () => openOptions(contentsToggle, "contents"));
      searchToggle.addEventListener("click", () => openOptions(searchToggle, "search"));
      document.addEventListener("pointerdown", (event) => {
        if (appearance.open && !appearance.contains(event.target)) appearance.open = false;
        if (options.open && !options.contains(event.target) && !contentsToggle.contains(event.target) && !searchToggle.contains(event.target)) options.close();
      });
      optionsClose.addEventListener("click", () => options.close());
      options.addEventListener("close", () => {
        if (options.open) return;
        contentsToggle.setAttribute("aria-expanded", "false");
        searchToggle.setAttribute("aria-expanded", "false");
        if (options.dataset.panel === "search") searchGeneration++;
      });
      window.addEventListener("hashchange", () => {
        if (tab.hidden) {
          options.close();
          appearance.open = false;
        }
      });
      close.addEventListener("click", () => {
        if (busy) return;
        const previousBook = recentList.querySelector('button[data-open-book="' + CSS.escape(positionKey) + '"]');
        syncLocation();
        resetBook();
        showError();
        setToolStatus("epub");
        setBusy(false);
        (previousBook || document.getElementById("epubBrowseBtn")).focus();
      });
      document.addEventListener("keydown", handleKeydown);
      viewport.addEventListener("click", handlePageClick);
      bookmarkButton.addEventListener("click", toggleBookmark);
      bookmarkList.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-bookmark-action]");
        if (!button || busy) return;
        const item = bookmarks.find((mark) => mark.cfi === button.dataset.cfi);
        if (!item) return;
        if (button.dataset.bookmarkAction === "remove") {
          removeBookmark(item);
          (bookmarkList.querySelector(".epub-bookmark-open") || chapters).focus();
          return;
        }
        options.close();
        focusViewport();
        navigate(() => display(item.cfi));
      });
      window.addEventListener("storage", (event) => {
        if (positionKey && (!event.key || event.key.startsWith(bookmarkPrefix()))) loadBookmarks();
      });
      searchForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const query = searchInput.value.trim();
        if (!query || !currentFile) return;
        const pattern = Array.from(
          query.replace(/\s+/g, " "),
          (character) => "\\^$.*+?()[]{}|".includes(character) ? "\\" + character : character
        ).join("");
        const matchesQuery = new RegExp("(" + pattern + ")", "giu");
        const generation = ++searchGeneration;
        const file = currentFile;
        let searchBook;
        let total = 0;
        let skipped = 0;
        searchResults.replaceChildren();
        searchStatus.textContent = "Searching\u2026";
        try {
          const data = await file.arrayBuffer();
          if (generation !== searchGeneration) return;
          searchBook = window.ePub({ replacements: "blobUrl" });
          await searchBook.open(data, "binary");
          await searchBook.opened;
          const sections = readingSections(searchBook);
          for (const [index, section] of sections.entries()) {
            if (generation !== searchGeneration) return;
            try {
              await section.load(searchBook.load.bind(searchBook));
              if (generation !== searchGeneration) return;
              const seen = /* @__PURE__ */ new Set();
              const matches = [...section.find(query), ...section.search(query)];
              const fragment = document.createDocumentFragment();
              for (const match of matches) {
                if (seen.has(match.cfi)) continue;
                seen.add(match.cfi);
                const item = document.createElement("li");
                const button = document.createElement("button");
                const sectionName = document.createElement("span");
                const excerpt = document.createElement("span");
                button.type = "button";
                button.className = "epub-search-result";
                button.dataset.cfi = match.cfi;
                sectionName.textContent = "Section " + (index + 1);
                const pieces = match.excerpt.trim().replace(/\s+/g, " ").split(matchesQuery);
                pieces.forEach((piece, index2) => {
                  if (index2 % 2 === 0) {
                    excerpt.append(piece);
                  } else {
                    const bold = document.createElement("strong");
                    bold.textContent = piece;
                    excerpt.append(bold);
                  }
                });
                button.append(sectionName, excerpt);
                item.append(button);
                fragment.append(item);
                total++;
                if (total >= 300) break;
              }
              searchResults.append(fragment);
            } catch (error2) {
              skipped++;
            } finally {
              section.unload();
            }
            if (total >= 300) break;
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
          if (generation !== searchGeneration) return;
          const count2 = total === 1 ? "1 result" : total + " results";
          const limit = total >= 300 ? "Showing the first 300 results." : count2 + ".";
          searchStatus.textContent = skipped ? limit + " Some sections could not be searched." : limit;
        } catch (error2) {
          if (generation === searchGeneration) searchStatus.textContent = "Could not search this book. Try again.";
        } finally {
          searchBook?.destroy();
        }
      });
      searchResults.addEventListener("click", (event) => {
        const result = event.target.closest("button[data-cfi]");
        if (!result || busy) return;
        const target = result.dataset.cfi;
        options.close();
        focusViewport();
        navigate(() => display(target));
      });
      recentList.addEventListener("click", async (event) => {
        const button = event.target.closest("button");
        if (!button || busy) return;
        if (button.dataset.removeBook) {
          setBusy(true);
          const id = button.dataset.removeBook;
          await forgetBook(id);
          try {
            localStorage.removeItem(id);
          } catch (e) {
          }
          await refreshRecentBooks();
          setBusy(false);
          (recentList.querySelector("button") || document.getElementById("epubBrowseBtn")).focus();
        } else if (button.dataset.openBook) {
          const entry = await getRecentBook(button.dataset.openBook);
          if (entry) openBook(new File([entry.file], entry.filename, { type: "application/epub+zip" }));
        }
      });
      new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      lastWidth = 0;
      lastHeight = 0;
      new ResizeObserver((entries) => {
        const width = Math.round(entries[0].contentRect.width);
        const height = Math.round(entries[0].contentRect.height);
        if (width <= 0 || height <= 0) {
          lastWidth = 0;
          lastHeight = 0;
          return;
        }
        queueReaderResize(width, height);
      }).observe(viewport);
      updateControls();
      refreshRecentBooks();
    }
  });

  // js/speed.js
  var require_speed = __commonJS({
    "js/speed.js"() {
      var engineUrl = "https://cdn.jsdelivr.net/npm/@cloudflare/speedtest@1.17.0/+esm";
      var measurementSteps = [
        { type: "latency", numPackets: 20 },
        { type: "download", bytes: 1e5, count: 9 },
        { type: "download", bytes: 1e6, count: 8 },
        { type: "download", bytes: 1e7, count: 6 },
        { type: "download", bytes: 25e6, count: 4 },
        { type: "download", bytes: 1e8, count: 3 },
        { type: "download", bytes: 25e7, count: 2 },
        { type: "upload", bytes: 1e5, count: 8 },
        { type: "upload", bytes: 1e6, count: 6 },
        { type: "upload", bytes: 1e7, count: 4 },
        { type: "upload", bytes: 25e6, count: 4 },
        { type: "upload", bytes: 5e7, count: 3 }
      ];
      var stages = [...document.querySelectorAll("[data-speed-stage]")];
      var status = document.getElementById("speedPhase");
      var runButton = document.getElementById("speedRunBtn");
      var SpeedTest;
      var importAttempts = 0;
      function renderResults(results) {
        const summary = results?.getSummary() ?? {};
        for (const stage of stages) {
          const type = stage.dataset.speedStage;
          const value = summary[type];
          stage.querySelector(".speed-stat-value").textContent = Number.isFinite(value) ? type === "latency" ? Math.round(value) + " ms" : (value / 1e6).toFixed(1) + " Mbps" : "\u2014";
        }
        return summary;
      }
      function renderStages(activeType, summary) {
        const activeIndex = stages.findIndex((stage) => stage.dataset.speedStage === activeType);
        for (const [index, stage] of stages.entries()) {
          if (index === activeIndex) stage.setAttribute("aria-current", "step");
          else stage.removeAttribute("aria-current");
          const passed = activeType === null || index < activeIndex;
          stage.toggleAttribute("data-done", passed && Number.isFinite(summary[stage.dataset.speedStage]));
        }
      }
      runButton.addEventListener("click", async () => {
        runButton.disabled = true;
        runButton.textContent = "Running\u2026";
        status.textContent = "";
        renderStages(null, renderResults());
        try {
          if (!SpeedTest) {
            const attempt = importAttempts++;
            const url = attempt ? engineUrl + "?retry=" + attempt : engineUrl;
            ({ default: SpeedTest } = await import(url));
          }
          const test = new SpeedTest({
            autoStart: false,
            measurements: measurementSteps,
            measureDownloadLoadedLatency: false,
            measureUploadLoadedLatency: false,
            abortRequestDuration: 12e3,
            abortTestDuration: 6e4,
            logMeasurementApiUrl: null,
            logAimApiUrl: null
          });
          let activeType;
          test.onPhaseChange = ({ measurement }) => {
            if (measurement.type === activeType) return;
            activeType = measurement.type;
            renderStages(activeType, renderResults(test.results));
          };
          test.onResultsChange = () => renderResults(test.results);
          test.onFinish = (results) => {
            const summary = renderResults(results);
            renderStages(null, summary);
            const count2 = stages.filter((stage) => Number.isFinite(summary[stage.dataset.speedStage])).length;
            status.textContent = count2 === stages.length ? "Test complete" : count2 ? "Partial results. Try again for all three measurements." : "Could not measure your connection. Try again.";
            runButton.textContent = count2 === stages.length ? "Run Again" : "Try Again";
            runButton.disabled = false;
          };
          test.play();
        } catch (error2) {
          console.error("Speed test failed to start", error2);
          renderStages(null, {});
          status.textContent = "Could not start the speed test. Try again.";
          runButton.textContent = "Try Again";
          runButton.disabled = false;
        }
      });
    }
  });

  // js/units.js
  try {
    (function() {
      const catNames = { length: "length", mass: "weight", temp: "temperature", time: "time", currency: "currency", volume: "volume" };
      const unitDB = {
        meter: { cat: "length", factor: 1, names: ["m", "meter", "meters", "metre", "metres"], display: "meters" },
        kilometer: { cat: "length", factor: 1e3, names: ["km", "kilometer", "kilometers"], display: "kilometers" },
        centimeter: { cat: "length", factor: 0.01, names: ["cm", "centimeter", "centimeters"], display: "centimeters" },
        millimeter: { cat: "length", factor: 1e-3, names: ["mm", "millimeter", "millimeters"], display: "millimeters" },
        mile: { cat: "length", factor: 1609.344, names: ["mi", "mile", "miles"], display: "miles" },
        yard: { cat: "length", factor: 0.9144, names: ["yd", "yard", "yards"], display: "yards" },
        foot: { cat: "length", factor: 0.3048, names: ["ft", "foot", "feet"], display: "feet" },
        inch: { cat: "length", factor: 0.0254, names: ["in", "inch", "inches"], display: "inches" },
        lightyear: { cat: "length", factor: 9460730472580800, names: ["ly", "lightyear", "lightyears", "light year", "light years"], display: "lightyears" },
        gram: { cat: "mass", factor: 1, names: ["g", "gram", "grams"], display: "grams" },
        kilogram: { cat: "mass", factor: 1e3, names: ["kg", "kilogram", "kilograms", "kilo", "kilos"], display: "kilograms" },
        pound: { cat: "mass", factor: 453.59237, names: ["lb", "lbs", "pound", "pounds"], display: "pounds" },
        ounce: { cat: "mass", factor: 28.34952, names: ["oz", "ounce", "ounces"], display: "ounces" },
        liter: { cat: "volume", factor: 1, names: ["l", "liter", "liters", "litre", "litres"], display: "liters" },
        milliliter: { cat: "volume", factor: 1e-3, names: ["ml", "milliliter", "milliliters", "millilitre", "millilitres"], display: "milliliters" },
        gallon: { cat: "volume", factor: 3.78541, names: ["gal", "gallon", "gallons"], display: "gallons" },
        celsius: { cat: "temp", names: ["c", "\xB0c", "celsius"], display: "\xB0C" },
        fahrenheit: { cat: "temp", names: ["f", "\xB0f", "fahrenheit"], display: "\xB0F" },
        kelvin: { cat: "temp", names: ["k", "kelvin"], display: "K" },
        second: { cat: "time", factor: 1, names: ["s", "sec", "second", "seconds"], display: "seconds" },
        minute: { cat: "time", factor: 60, names: ["min", "minute", "minutes"], display: "minutes" },
        hour: { cat: "time", factor: 3600, names: ["h", "hr", "hour", "hours"], display: "hours" },
        day: { cat: "time", factor: 86400, names: ["d", "day", "days"], display: "days" },
        usd: { cat: "currency", factor: 1, names: ["usd", "$", "dollar", "dollars", "us", "american", "america", "united states"], display: "USD" },
        eur: { cat: "currency", factor: 1.09, names: ["eur", "\u20AC", "euro", "euros", "eu", "european", "europe"], display: "EUR" },
        gbp: { cat: "currency", factor: 1.34, names: ["gbp", "\xA3", "pound sterling", "pounds sterling", "uk", "british", "britain", "england", "english"], display: "GBP" }
      };
      const numIn = document.getElementById("num-in");
      const numMeasure = document.getElementById("num-measure");
      const resultDisplay = document.getElementById("result-display");
      const historyContainer = document.getElementById("history-container");
      const srcState = { input: document.getElementById("src-in"), ghost: document.getElementById("src-ghost"), measure: document.getElementById("src-measure"), query: "", matches: [], selectedIdx: 0, acceptedUnit: null };
      const destState = { input: document.getElementById("dest-in"), ghost: document.getElementById("dest-ghost"), measure: document.getElementById("dest-measure"), query: "", matches: [], selectedIdx: 0, acceptedUnit: null };
      updateMeasure(numIn, numMeasure, null);
      updateUI(srcState);
      updateUI(destState);
      numIn.setAttribute("aria-describedby", "unit-input-hint");
      const hint2 = document.querySelector("#tab-units .hint-text");
      hint2.id = "unit-input-hint";
      hint2.textContent = "Space to jump \xB7 Decimal point, commas for thousands";
      resultDisplay.setAttribute("aria-live", "polite");
      function findMatches(query) {
        if (!query) return [];
        let results = [];
        for (const [unitId, data] of Object.entries(unitDB)) {
          for (const name of data.names) if (name.startsWith(query.toLowerCase())) results.push({ unitId, matchStr: name, cat: data.cat });
        }
        return results.sort((a, b) => a.matchStr.length - b.matchStr.length || a.matchStr.localeCompare(b.matchStr));
      }
      function updateMeasure(inputEl, measureEl, fullText) {
        measureEl.textContent = fullText || inputEl.value || (inputEl.id === "num-in" ? "0" : "unit");
      }
      function updateUI(state) {
        let typed = state.query || "", remainder = "", placeholderText = "unit";
        if (state.matches.length > 0 && typed) {
          remainder = state.matches[state.selectedIdx].matchStr.substring(typed.length);
        } else if (!typed && state === destState && srcState.acceptedUnit) {
          remainder = getDefaultDestAbbrev(srcState.acceptedUnit, unitDB[srcState.acceptedUnit].cat);
        }
        const typedSpan = document.createElement("span");
        const remainderSpan = document.createElement("span");
        typedSpan.style.color = typed || remainder ? "var(--text)" : "var(--border)";
        typedSpan.textContent = typed || (!remainder ? placeholderText : "");
        remainderSpan.style.color = "var(--ghost)";
        remainderSpan.textContent = remainder;
        state.ghost.replaceChildren(typedSpan, remainderSpan);
        updateMeasure(state.input, state.measure, typed + remainder || placeholderText);
      }
      function acceptCompletion(state, autoAdvanceTo) {
        let accepted = null;
        if (state.matches.length > 0) {
          accepted = state.matches[state.selectedIdx];
          state.acceptedUnit = accepted.unitId;
          state.input.value = accepted.matchStr;
          state.query = accepted.matchStr;
        } else if (state === destState && !state.query && srcState.acceptedUnit) {
          const matches = findMatches(getDefaultDestAbbrev(srcState.acceptedUnit, unitDB[srcState.acceptedUnit].cat));
          if (matches.length > 0) {
            accepted = matches[0];
            state.acceptedUnit = accepted.unitId;
            state.input.value = accepted.matchStr;
            state.query = accepted.matchStr;
          }
        } else if (state.acceptedUnit) {
          accepted = { unitId: state.acceptedUnit, cat: unitDB[state.acceptedUnit].cat };
        }
        state.matches = [];
        updateUI(state);
        if (autoAdvanceTo) autoAdvanceTo.focus();
        return accepted;
      }
      const defaultDestinations = {
        mass: { srcToDest: { pound: "kg", ounce: "kg", stone: "kg" }, default: "lb" },
        length: { srcToDest: { foot: "m", inch: "m", mile: "m", yard: "m" }, default: "ft" },
        temp: { srcToDest: { celsius: "f" }, default: "c" },
        time: { srcToDest: { minute: "h", millisecond: "h" }, default: "min" },
        currency: { srcToDest: { usd: "eur" }, default: "usd" },
        volume: { srcToDest: { gallon: "l", cup: "l" }, default: "gal" }
      };
      function getDefaultDestAbbrev(srcUnitId, cat) {
        const cfg = defaultDestinations[cat];
        return cfg ? cfg.srcToDest[srcUnitId] || cfg.default : "m";
      }
      function handleUnitInputEvent(e, state) {
        let val = state.input.value;
        if (state === srcState) {
          const lowerVal = val.toLowerCase();
          if (lowerVal.endsWith("to") || lowerVal.endsWith(" to")) {
            const prefix = val.slice(0, -(lowerVal.endsWith(" to") ? 3 : 2)).trim();
            if (prefix.length > 0 && findMatches(prefix).length > 0) {
              state.input.value = prefix;
              state.query = prefix;
              state.matches = findMatches(prefix);
              state.selectedIdx = 0;
              const accepted = acceptCompletion(state, destState.input);
              if (accepted) {
                if (destState.acceptedUnit && unitDB[destState.acceptedUnit].cat !== accepted.cat) {
                  destState.input.value = "";
                  destState.query = "";
                  destState.acceptedUnit = null;
                }
              }
              calculate();
              return;
            }
          }
        }
        state.query = val;
        state.acceptedUnit = null;
        state.matches = findMatches(state.query);
        state.selectedIdx = 0;
        updateUI(state);
        calculate();
      }
      function handleUnitKeydown(e, state, nextEl, prevEl, isDest) {
        if (e.key === "Tab") {
          if (!e.shiftKey) {
            acceptCompletion(state, null);
            calculate();
          }
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          if (isDest && e.key === "Enter") {
            e.preventDefault();
            acceptCompletion(state, nextEl);
            calculate();
            commitToHistory();
            return;
          }
          e.preventDefault();
          const accepted = acceptCompletion(state, nextEl);
          if (!isDest && accepted) {
            if (destState.acceptedUnit && unitDB[destState.acceptedUnit].cat !== accepted.cat) {
              destState.input.value = "";
              destState.query = "";
              destState.acceptedUnit = null;
            }
          }
          calculate();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          if (state.matches.length > 0) {
            state.selectedIdx = (state.selectedIdx + 1) % state.matches.length;
            updateUI(state);
            calculate();
          }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (state.matches.length > 0) {
            state.selectedIdx = (state.selectedIdx - 1 + state.matches.length) % state.matches.length;
            updateUI(state);
            calculate();
          }
        } else if (e.key === "Backspace" && state.input.value === "") {
          e.preventDefault();
          if (prevEl) prevEl.focus();
        }
      }
      function doMath(val, srcUnitId, destUnitId) {
        const src = unitDB[srcUnitId], dest = unitDB[destUnitId];
        if (src.cat === "temp") {
          let c = val;
          if (srcUnitId === "fahrenheit") c = (val - 32) * 5 / 9;
          else if (srcUnitId === "kelvin") c = val - 273.15;
          if (destUnitId === "celsius") return c;
          if (destUnitId === "fahrenheit") return c * 9 / 5 + 32;
          if (destUnitId === "kelvin") return c + 273.15;
        }
        return val * (src.factor / dest.factor);
      }
      function parseAmount(text) {
        const value = text.trim();
        if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return NaN;
        return Number(value.replace(/,/g, ""));
      }
      function formatResult(value) {
        const magnitude = Math.abs(value);
        return magnitude > 0 && magnitude < 1e-6 || magnitude > 999999999 ? value.toExponential(4) : Number(value.toPrecision(8)).toString();
      }
      function calculate() {
        resultDisplay.classList.remove("error", "preview", "show", "bounce");
        const val = parseAmount(numIn.value);
        let srcUnitId = srcState.acceptedUnit;
        if (!srcUnitId && srcState.matches.length > 0) srcUnitId = srcState.matches[srcState.selectedIdx].unitId;
        if (!Number.isFinite(val)) {
          if (numIn.value.trim()) {
            resultDisplay.textContent = "Enter a valid number (e.g. 1,000.5).";
            resultDisplay.classList.add("error", "show");
          }
          return;
        }
        if (!srcUnitId) return;
        let destUnitId = destState.acceptedUnit, isPreview = !srcState.acceptedUnit || !destState.acceptedUnit;
        if (!destUnitId) {
          if (destState.matches.length > 0) {
            destUnitId = destState.matches[destState.selectedIdx].unitId;
            isPreview = true;
          } else if (destState.query === "") {
            destUnitId = findMatches(getDefaultDestAbbrev(srcUnitId, unitDB[srcUnitId].cat))[0]?.unitId;
            isPreview = true;
          } else return;
        }
        if (!destUnitId || unitDB[srcUnitId].cat !== unitDB[destUnitId].cat) return;
        const outVal = doMath(val, srcUnitId, destUnitId), formatted = formatResult(outVal);
        resultDisplay.textContent = `${formatted} ${unitDB[destUnitId].display}${unitDB[destUnitId].cat === "currency" ? " (estimate)" : ""}`;
        if (isPreview) resultDisplay.classList.add("preview");
        resultDisplay.classList.add("show");
      }
      function commitToHistory() {
        const val = parseAmount(numIn.value);
        if (!Number.isFinite(val) || !srcState.acceptedUnit || !destState.acceptedUnit) return;
        const src = unitDB[srcState.acceptedUnit], dest = unitDB[destState.acceptedUnit];
        if (src.cat !== dest.cat) {
          resultDisplay.classList.remove("preview");
          resultDisplay.textContent = `Hmm, mismatched categories.`;
          resultDisplay.classList.add("error", "show", "bounce");
          return;
        }
        const outVal = doMath(val, srcState.acceptedUnit, destState.acceptedUnit), formatted = formatResult(outVal);
        const item = document.createElement("div");
        item.className = "history-item";
        const srcPart = document.createElement("span");
        srcPart.className = "src-part";
        srcPart.textContent = `${numIn.value} ${srcState.input.value}`;
        const equals = document.createElement("span");
        equals.className = "equals";
        equals.textContent = "=";
        const destPart = document.createElement("span");
        destPart.className = "dest-part";
        destPart.textContent = `${formatted} ${destState.input.value}${dest.cat === "currency" ? " (estimate)" : ""}`;
        item.append(srcPart, equals, destPart);
        historyContainer.prepend(item);
        numIn.value = "";
        srcState.input.value = "";
        destState.input.value = "";
        srcState.query = "";
        destState.query = "";
        srcState.acceptedUnit = null;
        destState.acceptedUnit = null;
        updateUI(srcState);
        updateUI(destState);
        updateMeasure(numIn, numMeasure, null);
        numIn.focus();
        resultDisplay.classList.remove("preview");
        resultDisplay.classList.add("bounce");
        setTimeout(() => {
          resultDisplay.classList.remove("bounce");
          calculate();
        }, 400);
      }
      numIn.addEventListener("input", () => {
        const match = numIn.value.match(/^([+-]?[\d,.]+(?:e[+-]?\d+)?)\s*([a-zA-Z°$€£¥₹]+)$/);
        if (match && Number.isFinite(parseAmount(match[1])) && findMatches(match[2]).length) {
          srcState.acceptedUnit = null;
          srcState.selectedIdx = 0;
          numIn.value = match[1];
          srcState.input.value = match[2];
          srcState.query = match[2];
          srcState.matches = findMatches(srcState.query);
          srcState.input.focus();
          updateUI(srcState);
        }
        updateMeasure(numIn, numMeasure, null);
        calculate();
      });
      numIn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (numIn.value) srcState.input.focus();
        }
      });
      srcState.input.addEventListener("input", (e) => handleUnitInputEvent(e, srcState));
      srcState.input.addEventListener("keydown", (e) => handleUnitKeydown(e, srcState, destState.input, numIn, false));
      destState.input.addEventListener("input", (e) => handleUnitInputEvent(e, destState));
      destState.input.addEventListener("keydown", (e) => handleUnitKeydown(e, destState, null, srcState.input, true));
    })();
  } catch (e) {
    console.error("Units converter failed to init", e);
  }

  // js/clock.js
  init_util();
  try {
    (function() {
      const big = document.getElementById("clockBig");
      const zoneEl = document.getElementById("clockZone");
      const dateEl = document.getElementById("clockDate");
      const worldEl = document.getElementById("clockWorld");
      const tabClock = document.getElementById("tab-clock");
      const timeOptions = { hour: "2-digit", minute: "2-digit", hour12: true };
      const zones = [
        { l: "New York", t: "America/New_York" },
        { l: "London", t: "Europe/London" },
        { l: "Delhi", t: "Asia/Kolkata" },
        { l: "Tokyo", t: "Asia/Tokyo" }
      ].map((zone) => ({
        ...zone,
        minuteFormat: new Intl.DateTimeFormat("en-US", { ...timeOptions, timeZone: zone.t }),
        secondFormat: new Intl.DateTimeFormat("en-US", { ...timeOptions, timeZone: zone.t, second: "2-digit" })
      }));
      const localFormat = new Intl.DateTimeFormat("en-US", { ...timeOptions, second: "2-digit" });
      const dateFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
      const localZoneLabel = localFormat.resolvedOptions().timeZone.split("/").pop().replace(/_/g, " ");
      const tipCtrl = createFsTipController(document.getElementById("clockFsTip"));
      worldEl.innerHTML = zones.map((x, i) => `<div class="world-chip" data-idx="${i}" title="Click to enlarge"><span class="world-time"></span><span class="world-label">${x.l}</span></div>`).join("");
      const worldTimes = worldEl.querySelectorAll(".world-time");
      const timeNode = big.firstChild;
      const ampmEl = big.querySelector(".ampm");
      let enlarged = null;
      let active = false, tickInterval, lastMinute = -1;
      function tk() {
        const now = /* @__PURE__ */ new Date();
        const [time, period] = (enlarged?.secondFormat || localFormat).format(now).split(/\s+/);
        timeNode.nodeValue = time;
        ampmEl.textContent = period;
        zoneEl.textContent = enlarged?.l || localZoneLabel;
        const minute = Math.floor(now.getTime() / 6e4);
        if (minute === lastMinute) return;
        lastMinute = minute;
        dateEl.textContent = dateFormat.format(now);
        zones.forEach((zone, i) => {
          worldTimes[i].textContent = zone.minuteFormat.format(now);
        });
      }
      function syncRefresh() {
        clearInterval(tickInterval);
        if (!active || document.hidden) return;
        tk();
        tickInterval = setInterval(tk, 1e3);
      }
      window.addEventListener("toolchange", (event) => {
        const entering = !active && event.detail === "clock";
        active = event.detail === "clock";
        if (entering) tipCtrl.show();
        else if (!active) tipCtrl.hide();
        syncRefresh();
      });
      document.addEventListener("visibilitychange", syncRefresh);
      big.addEventListener("click", (e) => {
        e.stopPropagation();
        if (document.fullscreenElement) return;
        tipCtrl.hide();
        tabClock.classList.toggle("simple-mode");
        enlarged = null;
        tk();
      });
      tabClock.addEventListener("click", (e) => {
        if (tabClock.classList.contains("simple-mode") && e.target !== big && !e.target.closest(".world-chip") && !e.target.closest(".time-controls")) {
          tabClock.classList.remove("simple-mode");
          enlarged = null;
          tk();
        }
      });
      worldEl.addEventListener("click", (e) => {
        const chip = e.target.closest(".world-chip");
        if (!chip) return;
        enlarged = zones[Number(chip.dataset.idx)];
        tabClock.classList.add("simple-mode");
        tk();
      });
    })();
  } catch (e) {
    console.error("Clock failed to init", e);
  }

  // js/audio.js
  var audioCtx;
  var isMuted = false;
  document.querySelectorAll(".muteToggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      isMuted = !isMuted;
      document.querySelectorAll(".muteToggle").forEach((b) => b.classList.toggle("muted", isMuted));
      document.querySelectorAll(".icon-unmuted").forEach((el) => {
        isMuted ? el.setAttribute("hidden", "") : el.removeAttribute("hidden");
      });
      document.querySelectorAll(".icon-muted").forEach((el) => {
        !isMuted ? el.setAttribute("hidden", "") : el.removeAttribute("hidden");
      });
    });
  });
  function ensureAudioContext() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function playBeep() {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    const playOsc = (freq, time, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + time);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + time);
      osc.start(ctx.currentTime + time);
      osc.stop(ctx.currentTime + time + dur);
    };
    playOsc(880, 0, 0.2);
    playOsc(880, 0.3, 0.2);
    playOsc(1100, 0.6, 0.4);
  }

  // js/timer.js
  init_util();
  try {
    (function() {
      let remainingMs = 0, deadline = 0, tickTimeout, running = false, alarmInterval = null, permissionRequested = false;
      const btn = document.getElementById("timerToggle"), tH = document.getElementById("tH"), tM = document.getElementById("tM"), tS = document.getElementById("tS");
      const tabTimer = document.getElementById("tab-timer");
      const timerInputs = document.getElementById("timerInputs");
      const timerFsBtn = document.getElementById("timerFsBtn");
      const tipCtrl = createFsTipController(document.getElementById("timerFsTip"));
      function syncFullscreenButton() {
        if (timerFsBtn) timerFsBtn.disabled = !running && !document.fullscreenElement?.contains(tabTimer);
      }
      document.addEventListener("fullscreenchange", syncFullscreenButton);
      timerInputs.addEventListener("click", (e) => {
        e.stopPropagation();
        if (document.fullscreenElement) return;
        if (running) {
          tabTimer.classList.toggle("simple-mode");
          tipCtrl.hide();
        }
      });
      tabTimer.addEventListener("click", (e) => {
        if (tabTimer.classList.contains("simple-mode") && !timerInputs.contains(e.target) && !e.target.closest(".time-controls") && !e.target.closest(".controls-row")) {
          tabTimer.classList.remove("simple-mode");
        }
      });
      [tH, tM, tS].forEach((inp) => {
        inp.addEventListener("blur", () => {
          if (!inp.value) inp.value = "00";
          else inp.value = String(parseInt(inp.value)).padStart(2, "0");
        });
        inp.addEventListener("input", () => {
          if (inp.value.length > 2) inp.value = inp.value.slice(-2);
          remainingMs = 0;
        });
        inp.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          startTimer();
        });
      });
      function setInputsReadonly(isRO) {
        tH.disabled = isRO;
        tM.disabled = isRO;
        tS.disabled = isRO;
      }
      function stopAlarm() {
        clearInterval(alarmInterval);
        alarmInterval = null;
        btn.textContent = "Start";
        running = false;
        tH.value = "00";
        tM.value = "00";
        tS.value = "00";
        syncFullscreenButton();
      }
      function updateTimer() {
        clearTimeout(tickTimeout);
        remainingMs = Math.max(0, deadline - Date.now());
        const seconds = Math.ceil(remainingMs / 1e3);
        tH.value = String(Math.floor(seconds / 3600)).padStart(2, "0");
        tM.value = String(Math.floor(seconds % 3600 / 60)).padStart(2, "0");
        tS.value = String(seconds % 60).padStart(2, "0");
        if (remainingMs > 0) {
          tickTimeout = setTimeout(updateTimer, remainingMs - (seconds - 1) * 1e3);
          return;
        }
        running = false;
        setInputsReadonly(false);
        btn.textContent = "Stop Alarm";
        syncFullscreenButton();
        tipCtrl.hide();
        playBeep();
        alarmInterval = setInterval(playBeep, 1200);
        if ("Notification" in window && Notification.permission === "granted") new Notification("Timer finished!");
      }
      function pauseTimer() {
        updateTimer();
        if (!running) return;
        clearTimeout(tickTimeout);
        btn.textContent = "Resume";
        running = false;
        setInputsReadonly(false);
        syncFullscreenButton();
        tipCtrl.hide();
      }
      function resumeTimer() {
        if (remainingMs === 0) {
          const seconds = Number(tH.value) * 3600 + Number(tM.value) * 60 + Number(tS.value);
          if (!Number.isFinite(seconds) || seconds <= 0) return;
          remainingMs = seconds * 1e3;
        }
        deadline = Date.now() + remainingMs;
        running = true;
        btn.textContent = "Pause";
        setInputsReadonly(true);
        syncFullscreenButton();
        tipCtrl.show();
        updateTimer();
      }
      function startTimer() {
        if (!permissionRequested && "Notification" in window) {
          Notification.requestPermission();
          permissionRequested = true;
        }
        ensureAudioContext();
        if (alarmInterval) {
          stopAlarm();
          return;
        }
        if (running) {
          pauseTimer();
          return;
        }
        resumeTimer();
      }
      btn.addEventListener("click", startTimer);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && running) updateTimer();
      });
      document.getElementById("timerReset").addEventListener("click", () => {
        clearTimeout(tickTimeout);
        if (alarmInterval) clearInterval(alarmInterval);
        alarmInterval = null;
        running = false;
        remainingMs = 0;
        btn.textContent = "Start";
        setInputsReadonly(false);
        tH.value = "00";
        tM.value = "00";
        tS.value = "00";
        syncFullscreenButton();
        tipCtrl.hide();
      });
    })();
  } catch (e) {
    console.error("Timer failed to init", e);
  }

  // js/alarm.js
  init_util();
  try {
    (function() {
      const h = document.getElementById("aH"), m = document.getElementById("aM"), ampm = document.getElementById("aAmPm"), btn = document.getElementById("alarmToggle");
      let intv, deadline, active = false, ringing = false, ringIntv, permissionRequested = false;
      const tipCtrl = createFsTipController(document.getElementById("alarmFsTip"));
      [h, m].forEach((inp) => {
        inp.addEventListener("blur", () => {
          if (!inp.value) inp.value = "00";
          else inp.value = String(parseInt(inp.value)).padStart(2, "0");
        });
        inp.addEventListener("input", () => {
          if (inp.value.length > 2) inp.value = inp.value.slice(-2);
        });
      });
      function setInputsReadonly(isRO) {
        h.disabled = isRO;
        m.disabled = isRO;
        ampm.disabled = isRO;
      }
      function checkAlarm() {
        if (!active || ringing || Date.now() < deadline) return;
        clearInterval(intv);
        ringing = true;
        btn.textContent = "Stop Alarm";
        playBeep();
        ringIntv = setInterval(playBeep, 1200);
        if ("Notification" in window && Notification.permission === "granted") new Notification("Alarm Ringing!");
      }
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) checkAlarm();
      });
      btn.addEventListener("click", () => {
        if (!permissionRequested && "Notification" in window) {
          Notification.requestPermission();
          permissionRequested = true;
        }
        ensureAudioContext();
        if (ringing) {
          clearInterval(ringIntv);
          ringing = false;
          active = false;
          btn.textContent = "Set Alarm";
          setInputsReadonly(false);
          tipCtrl.hide();
        } else if (active) {
          clearInterval(intv);
          active = false;
          btn.textContent = "Set Alarm";
          setInputsReadonly(false);
          tipCtrl.hide();
        } else {
          const hour = h.valueAsNumber, minute = m.valueAsNumber;
          if (!h.reportValidity() || !m.reportValidity() || !Number.isInteger(hour) || !Number.isInteger(minute)) return;
          const now = Date.now();
          const next = new Date(now);
          const targetHour = hour % 12 + (ampm.value === "PM" ? 12 : 0);
          next.setHours(targetHour, minute, 0, 0);
          if (next.getTime() <= now) {
            next.setDate(next.getDate() + 1);
            next.setHours(targetHour, minute, 0, 0);
          }
          deadline = next.getTime();
          active = true;
          btn.textContent = "Cancel Alarm";
          setInputsReadonly(true);
          intv = setInterval(checkAlarm, 1e3);
          tipCtrl.show();
        }
      });
    })();
  } catch (e) {
    console.error("Alarm failed to init", e);
  }

  // js/stopwatch.js
  init_util();
  try {
    (function() {
      let started = 0, elapsed = 0, interval, running = false, active = false, laps = [];
      const big = document.getElementById("swBig"), bTog = document.getElementById("swToggle"), lst = document.getElementById("swLaps");
      const tabSW = document.getElementById("tab-stopwatch");
      const tipCtrl = createFsTipController(document.getElementById("swFsTip"));
      function fmt(ms) {
        const totalSeconds = Math.floor(ms / 1e3);
        const hours = Math.floor(totalSeconds / 3600);
        const pad = (value) => String(value).padStart(2, "0");
        const clock = `${pad(Math.floor(totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}.${pad(Math.floor(ms / 10) % 100)}`;
        return hours ? `${pad(hours)}:${clock}` : clock;
      }
      function currentElapsed() {
        return running ? elapsed + performance.now() - started : elapsed;
      }
      function refresh() {
        big.textContent = fmt(currentElapsed());
      }
      function syncRefresh() {
        clearInterval(interval);
        if (!active || document.hidden) return;
        refresh();
        if (running) interval = setInterval(refresh, 47);
      }
      window.addEventListener("toolchange", (event) => {
        active = event.detail === "stopwatch";
        syncRefresh();
      });
      document.addEventListener("visibilitychange", syncRefresh);
      bTog.addEventListener("click", () => {
        if (running) {
          elapsed = currentElapsed();
          running = false;
          bTog.textContent = "Resume";
          tipCtrl.hide();
        } else {
          started = performance.now();
          running = true;
          bTog.textContent = "Stop";
          tipCtrl.show();
        }
        syncRefresh();
      });
      document.getElementById("swLap").addEventListener("click", () => {
        if (!running) return;
        const lap = currentElapsed();
        laps.unshift(lap);
        lst.innerHTML = laps.map((l, i) => `<div><span>Lap ${laps.length - i}</span><span>${fmt(l)}</span></div>`).join("");
        big.textContent = fmt(lap);
      });
      document.getElementById("swReset").addEventListener("click", () => {
        running = false;
        elapsed = 0;
        laps = [];
        bTog.textContent = "Start";
        lst.replaceChildren();
        tipCtrl.hide();
        syncRefresh();
      });
      big.addEventListener("click", (e) => {
        e.stopPropagation();
        if (document.fullscreenElement) return;
        if (running || tabSW.classList.contains("simple-mode")) {
          tabSW.classList.toggle("simple-mode");
          tipCtrl.hide();
        }
      });
      tabSW.addEventListener("click", (e) => {
        if (tabSW.classList.contains("simple-mode") && e.target !== big && !e.target.closest(".time-controls, .controls-row")) {
          tabSW.classList.remove("simple-mode");
        }
      });
    })();
  } catch (e) {
    console.error("Stopwatch failed to init", e);
  }

  // js/wordcount.js
  var input = document.getElementById("wcInput");
  var highlight = document.getElementById("wcHighlight");
  var wcWords = document.getElementById("wcWords");
  var wcChars = document.getElementById("wcChars");
  var wcCharsNoSpace = document.getElementById("wcCharsNoSpace");
  var wcSentences = document.getElementById("wcSentences");
  var wcParagraphs = document.getElementById("wcParagraphs");
  var wcReadTime = document.getElementById("wcReadTime");
  var wcWordLimit = document.getElementById("wcWordLimit");
  var wcCharLimit = document.getElementById("wcCharLimit");
  function syncScroll() {
    highlight.scrollTop = input.scrollTop;
    highlight.scrollLeft = input.scrollLeft;
  }
  function renderHighlight(text, wordLimit, charLimit) {
    let splitIndex = text.length;
    if (charLimit > 0 && charLimit < splitIndex) splitIndex = charLimit;
    if (wordLimit > 0) {
      let wordCount = 0, inWord = false;
      for (let i = 0; i < text.length; i++) {
        const isSpace = text[i] === " " || text[i] === "\n" || text[i] === "	" || text[i] === "\r";
        if (!isSpace && !inWord) {
          wordCount++;
          inWord = true;
        } else if (isSpace) {
          inWord = false;
        }
        if (wordCount >= wordLimit && (isSpace || i === text.length - 1)) {
          splitIndex = Math.min(splitIndex, i + 1);
          break;
        }
      }
    }
    if (splitIndex > 0 && splitIndex < text.length) {
      const mark = document.createElement("mark");
      mark.textContent = text.slice(0, splitIndex);
      highlight.replaceChildren(mark, text.slice(splitIndex));
    } else {
      highlight.replaceChildren();
    }
  }
  function count() {
    const text = input.value;
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, "").length;
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
    const readSec = Math.round(words / 200 * 60);
    const readTime = readSec < 60 ? readSec + "s" : readSec < 600 ? Math.floor(readSec / 60) + "m " + readSec % 60 + "s" : Math.round(readSec / 60) + "m";
    const wl = parseInt(wcWordLimit.value, 10) || 0;
    const cl = parseInt(wcCharLimit.value, 10) || 0;
    renderHighlight(text, wl, cl);
    wcWords.textContent = words;
    wcChars.textContent = chars;
    wcCharsNoSpace.textContent = charsNoSpace;
    wcSentences.textContent = sentences;
    wcParagraphs.textContent = paragraphs;
    wcReadTime.textContent = readTime;
  }
  input.addEventListener("input", count);
  input.addEventListener("scroll", syncScroll);
  wcWordLimit.addEventListener("input", count);
  wcCharLimit.addEventListener("input", count);

  // js/converter.js
  init_util();
  var ConversionDependencyError = class extends Error {
  };
  async function loadConverterScript(url) {
    try {
      await loadScript(url);
    } catch (cause) {
      throw new ConversionDependencyError("Could not load a conversion library. Check your connection and retry.", { cause });
    }
  }
  try {
    (function() {
      let curr = null, sizes = {}, bmpCache = null;
      let fileVersion = 0;
      let videoJob, videoRetry;
      const info = document.getElementById("cvFileInfo"), acts = document.getElementById("cvActions"), err = document.getElementById("cvError");
      const retry = document.querySelector("#cvStatus .tool-retry");
      const RASTER = ["png", "jpg", "jpeg", "webp", "bmp", "gif", "ico", "tif", "tiff", "heic", "heif"];
      const VIDEO = ["mp4", "m4v", "mov", "webm", "mkv", "avi", "mpeg", "mpg"];
      const videoTargets = [
        { fmt: "mp4", label: "Convert to MP4" },
        { fmt: "webm", label: "Convert to WebM" },
        { fmt: "mp3", label: "Extract Audio (MP3)" }
      ];
      function clearError() {
        err.hidden = true;
      }
      function showError2(msg) {
        err.hidden = false;
        err.textContent = msg;
      }
      function targetsFor(ext) {
        if (RASTER.includes(ext)) return [{ fmt: "png", label: "PNG" }, { fmt: "jpeg", label: "JPEG" }, { fmt: "webp", label: "WEBP" }];
        if (ext === "pdf") return [{ fmt: "md", label: "MD" }, { fmt: "txt", label: "TXT" }];
        if (ext === "txt" || ext === "md") return [{ fmt: "pdf", label: "PDF" }];
        if (ext === "html" || ext === "htm" || ext === "docx") return [{ fmt: "txt", label: "TXT" }, { fmt: "md", label: "MD" }, { fmt: "pdf", label: "PDF" }];
        if (ext === "xlsx") return [{ fmt: "csv", label: "CSV" }, { fmt: "txt", label: "TXT" }];
        if (ext === "pptx") return [{ fmt: "txt", label: "TXT" }, { fmt: "md", label: "MD" }];
        return [];
      }
      async function getBitmap(f) {
        if (bmpCache && bmpCache.file === f) return bmpCache.bmp;
        const ext = getExt(f.name);
        let blob = f;
        if (ext === "heic" || ext === "heif") {
          await loadConverterScript("https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js");
          blob = [].concat(await heic2any({ blob: f, toType: "image/png" }))[0];
        } else if (ext === "tif" || ext === "tiff") blob = await tiffToBlob(f);
        const bmp = await createImageBitmap(blob);
        if (curr === f) bmpCache = { file: f, bmp };
        return bmp;
      }
      async function tiffToBlob(f) {
        await loadConverterScript("https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js");
        const buf = new Uint8Array(await f.arrayBuffer()), ifds = UTIF.decode(buf);
        UTIF.decodeImage(buf, ifds[0]);
        const rgba = UTIF.toRGBA8(ifds[0]);
        const c = document.createElement("canvas");
        c.width = ifds[0].width;
        c.height = ifds[0].height;
        const ctx = c.getContext("2d"), img = ctx.createImageData(c.width, c.height);
        img.data.set(rgba);
        ctx.putImageData(img, 0, 0);
        return await new Promise((r) => c.toBlob(r, "image/png"));
      }
      async function rasterTo(fmt, f) {
        const bmp = await getBitmap(f), c = document.createElement("canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        const ctx = c.getContext("2d");
        if (fmt === "jpeg") {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(bmp, 0, 0);
        const blob = await new Promise((r) => c.toBlob(r, "image/" + fmt, 0.92));
        if (!blob) throw new Error("This browser cannot encode " + fmt.toUpperCase());
        return blob;
      }
      async function pdfPages(f) {
        await loadConverterScript(PDF_JS_URL);
        configurePdfWorker();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, pages = [];
        for (let i = 1; i <= doc.numPages; i++) {
          let p = "";
          (await (await doc.getPage(i)).getTextContent()).items.forEach((it) => p += (p && !p.endsWith(" ") ? " " : "") + it.str);
          pages.push(p);
        }
        return pages;
      }
      async function docxHtml(f) {
        await loadConverterScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
        return (await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value;
      }
      async function htmlOf(f, ext) {
        if (ext === "html" || ext === "htm") return await f.text();
        if (ext === "docx") return await docxHtml(f);
        throw new Error("Not an HTML source");
      }
      function stripHtml(html) {
        const d = document.createElement("div");
        d.innerHTML = html;
        d.querySelectorAll("br").forEach((e) => e.replaceWith("\n"));
        d.querySelectorAll("p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article").forEach((e) => {
          e.appendChild(document.createTextNode("\n"));
        });
        return (d.textContent || "").replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n").trim();
      }
      let _td;
      async function toMd(html) {
        if (!_td) {
          await loadConverterScript("https://cdn.jsdelivr.net/npm/turndown@7.2.0/dist/turndown.min.js");
          _td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
        }
        return _td.turndown(html);
      }
      async function pptxText(f) {
        await loadConverterScript(JSZIP_URL);
        const zip = await JSZip.loadAsync(await f.arrayBuffer());
        const slides = Object.keys(zip.files).filter((n) => /ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/slide(\d+)/)[1] - +b.match(/slide(\d+)/)[1]);
        const out = [];
        for (const s of slides) {
          const xml = await zip.files[s].async("string");
          const runs = xml.match(/<a:t>([\s\S]*?)<\/a:t>/g) || [];
          out.push(runs.map((x) => x.replace(/<a:t>|<\/a:t>/g, "")).join(" ").trim());
        }
        return out.map((t, i) => `## Slide ${i + 1}

${t}`).join("\n\n");
      }
      async function xlsxText(f, asCsv) {
        await loadConverterScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
        const wb = XLSX.read(await f.arrayBuffer(), { type: "array" }), out = [];
        wb.SheetNames.forEach((n) => {
          out.push("# " + n);
          XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }).forEach((r) => out.push(r.join(asCsv ? "," : "	")));
        });
        return out.join("\n");
      }
      async function textToPdf(text) {
        await loadConverterScript(PDF_LIB_URL);
        const doc = await PDFLib.PDFDocument.create(), font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        const size = 12, lineH = 16, margin = 40, maxW = 595 - margin * 2;
        let page = doc.addPage([595, 842]), y = page.getHeight() - margin, line = "";
        const newPage = () => {
          page = doc.addPage([595, 842]);
          y = page.getHeight() - margin;
        };
        for (const w of text.split(/\s+/)) {
          const test = line ? line + " " + w : w;
          if (font.widthOfTextAtSize(test, size) > maxW) {
            page.drawText(line, { x: margin, y, size, font, maxWidth: maxW, lineHeight: lineH });
            y -= lineH;
            line = w;
            if (y < margin) newPage();
          } else line = test;
        }
        if (line) page.drawText(line, { x: margin, y, size, font, maxWidth: maxW, lineHeight: lineH });
        return new Blob([await doc.save()], { type: "application/pdf" });
      }
      async function produceFromPdf(fmt, f) {
        const pages = await pdfPages(f);
        if (fmt === "md") return new Blob([pages.map((p, i) => `## Page ${i + 1}

${p}`).join("\n\n")], { type: "text/markdown" });
        if (fmt === "txt") return new Blob([pages.map((p, i) => `Page ${i}
${"-".repeat(20)}
${p}`).join("\n\n")], { type: "text/plain" });
        throw new Error("Unsupported conversion");
      }
      async function produceFromText(fmt, f) {
        if (fmt !== "pdf") throw new Error("Unsupported conversion");
        return textToPdf(await f.text());
      }
      async function produceFromHtml(fmt, f, ext) {
        const html = await htmlOf(f, ext);
        if (fmt === "txt") return new Blob([stripHtml(html)], { type: "text/plain" });
        if (fmt === "md") return new Blob([await toMd(html)], { type: "text/markdown" });
        if (fmt === "pdf") return textToPdf(stripHtml(html));
        throw new Error("Unsupported conversion");
      }
      async function produceFromXlsx(fmt, f) {
        if (fmt === "csv") return new Blob([await xlsxText(f, true)], { type: "text/csv" });
        if (fmt === "txt") return new Blob([await xlsxText(f, false)], { type: "text/plain" });
        throw new Error("Unsupported conversion");
      }
      async function produceFromPptx(fmt, f) {
        const txt = await pptxText(f);
        if (fmt === "txt") return new Blob([txt], { type: "text/plain" });
        if (fmt === "md") return new Blob([txt], { type: "text/markdown" });
        throw new Error("Unsupported conversion");
      }
      async function produce(fmt, f, ext) {
        if (RASTER.includes(ext)) return rasterTo(fmt, f);
        if (ext === "pdf") return produceFromPdf(fmt, f);
        if (ext === "txt" || ext === "md") return produceFromText(fmt, f);
        if (ext === "html" || ext === "htm" || ext === "docx") return produceFromHtml(fmt, f, ext);
        if (ext === "xlsx") return produceFromXlsx(fmt, f);
        if (ext === "pptx") return produceFromPptx(fmt, f);
        throw new Error("Unsupported conversion");
      }
      const EXT = { jpeg: "jpg", png: "png", webp: "webp", md: "md", txt: "txt", pdf: "pdf", csv: "csv" };
      async function downloadVideo(fmt) {
        if (!curr || videoJob) return;
        const job = new AbortController();
        const file = curr;
        const buttons = acts.querySelectorAll("button");
        videoJob = job;
        videoRetry = null;
        clearError();
        buttons.forEach((button) => {
          button.disabled = true;
        });
        setFileToolBusy("cv", true);
        setToolStatus("cv", "Loading Video Converter\u2026");
        let video;
        try {
          video = await Promise.resolve().then(() => (init_video(), video_exports));
          const output = await video.convertVideo(file, fmt, {
            signal: job.signal,
            onReady: () => setToolStatus("cv", fmt === "mp3" ? "Extracting Audio\u2026" : "Converting Video\u2026")
          });
          if (job.signal.aborted) return;
          const base = file.name.replace(/\.[^.]+$/, "");
          const suffix = getExt(file.name) === fmt ? "-converted" : "";
          triggerDownload(output, `${base}${suffix}.${fmt}`);
          setToolStatus("cv", "Download Started", { state: "success" });
        } catch (error2) {
          if (job.signal.aborted) return;
          if (video && error2 instanceof video.VideoEngineLoadError) {
            videoRetry = fmt;
            setToolStatus("cv", error2.message, { state: "error", retry: true });
          } else {
            setToolStatus("cv");
            showError2(error2.message || "Could not process this video.");
          }
        } finally {
          if (videoJob === job) {
            videoJob = null;
            buttons.forEach((button) => {
              button.disabled = false;
            });
            setFileToolBusy("cv", false);
          }
        }
      }
      async function setFile(f) {
        const version = ++fileVersion;
        videoJob?.abort();
        videoJob = null;
        videoRetry = null;
        curr = f;
        sizes = {};
        bmpCache = null;
        clearError();
        acts.replaceChildren();
        setToolStatus("cv");
        if (!f) {
          info.hidden = true;
          setFileToolBusy("cv", false);
          return;
        }
        setFileToolBusy("cv", true);
        try {
          const sizeErr = checkFileSize(f, MAX_CONVERT_MB);
          if (sizeErr) {
            showError2(sizeErr);
            info.hidden = true;
            curr = null;
            return;
          }
          info.hidden = false;
          document.getElementById("cvFileName").textContent = f.name;
          document.getElementById("cvFileMeta").textContent = formatBytes(f.size);
          setToolStatus("cv", `Reading ${f.name}\u2026`);
          await yieldToBrowser();
          if (version !== fileVersion) return;
          let ext = getExt(f.name);
          if (VIDEO.includes(ext) || f.type.startsWith("video/")) {
            acts.innerHTML = videoTargets.map(({ fmt, label }) => `<button type="button" class="format-btn" data-video-format="${fmt}">${label}</button>`).join("");
            setToolStatus("cv");
            return;
          }
          if (!targetsFor(ext).length) {
            const head = (await f.slice(0, 512).text()).trim().toLowerCase();
            if (/^<!doctype html|<html|<\?xml/.test(head)) ext = "html";
          }
          if (version !== fileVersion) return;
          const targets = targetsFor(ext);
          if (!targets.length) {
            showError2("Unsupported file type" + (ext ? ` (.${ext})` : "") + ".");
            return;
          }
          if (RASTER.includes(ext)) {
            const bmp = await getBitmap(f);
            if (version !== fileVersion) return;
            const px = bmp.width * bmp.height, maxPx = MAX_RASTER_MP * 1e6;
            if (px > maxPx) {
              const width = bmp.width, height = bmp.height;
              bmp.close();
              bmpCache = null;
              curr = null;
              showError2(`Image is ${width}\xD7${height} (${(px / 1e6).toFixed(0)} MP) \u2014 the limit for this tool is ${MAX_RASTER_MP} MP. Try a smaller or lower-resolution image.`);
              return;
            }
          }
          let completed = 0, successful = 0, dependencyError;
          acts.innerHTML = targets.map((t) => `<button class="format-btn calcing" data-fmt="${t.fmt}" disabled>${t.label}<span class="fmt-size">\u2026</span></button>`).join("");
          setToolStatus("cv", `Preparing Formats\u2026 (0/${targets.length})`, { value: 0, max: targets.length });
          await yieldToBrowser();
          if (version !== fileVersion) return;
          await Promise.all(targets.map(async (t) => {
            const btn = acts.querySelector(`.format-btn[data-fmt="${t.fmt}"]`);
            try {
              const blob = await produce(t.fmt, f, ext);
              if (version !== fileVersion) return;
              sizes[t.fmt] = blob;
              btn.querySelector(".fmt-size").textContent = " \xB7 " + formatBytes(blob.size);
              successful++;
            } catch (e) {
              if (version !== fileVersion) return;
              btn.querySelector(".fmt-size").textContent = " \xB7 n/a";
              btn.classList.add("failed");
              btn.title = e.message || "This format could not be prepared.";
              if (e instanceof ConversionDependencyError) dependencyError = e;
            } finally {
              if (version === fileVersion) {
                completed++;
                btn.classList.remove("calcing");
                setToolStatus("cv", `Preparing Formats\u2026 (${completed}/${targets.length})`, { value: completed, max: targets.length });
              }
            }
          }));
          if (version !== fileVersion) return;
          acts.querySelectorAll(".format-btn:not(.failed)").forEach((btn) => btn.disabled = false);
          if (dependencyError) setToolStatus("cv", dependencyError.message, { state: "error", retry: true });
          else if (successful) setToolStatus("cv", targets.length === 1 ? "Format Ready to Download" : `${successful} of ${targets.length} Formats Ready to Download`, { state: "success" });
          else {
            setToolStatus("cv");
            showError2("Could not prepare this file. Try another file or format.");
          }
        } catch (e) {
          if (version !== fileVersion) return;
          if (e instanceof ConversionDependencyError) {
            setToolStatus("cv", e.message, { state: "error", retry: true });
          } else {
            acts.replaceChildren();
            curr = null;
            showError2("Could not read this file: " + (e.message || e));
          }
        } finally {
          if (version === fileVersion) {
            if (!err.hidden) setToolStatus("cv");
            setFileToolBusy("cv", false);
          }
        }
      }
      wireDropzone(document.getElementById("cvDropzone"), document.getElementById("cvFileInput"), document.getElementById("cvBrowseBtn"), (files) => setFile(files[0]));
      const cvMaxEl = document.querySelector("#cvMaxSize .upload-size");
      if (cvMaxEl) cvMaxEl.textContent = `${MAX_CONVERT_MB} MB`;
      document.getElementById("cvClearBtn").addEventListener("click", () => setFile(null));
      retry.addEventListener("click", () => {
        if (videoRetry) downloadVideo(videoRetry);
        else if (curr) setFile(curr);
      });
      acts.addEventListener("click", (e) => {
        const videoButton = e.target.closest("button[data-video-format]");
        if (videoButton && !videoButton.disabled) {
          downloadVideo(videoButton.dataset.videoFormat);
          return;
        }
        const btn = e.target.closest(".format-btn");
        if (!btn || btn.disabled || !curr) return;
        const fmt = btn.dataset.fmt, base = curr.name.replace(/\.[^.]+$/, "");
        clearError();
        try {
          triggerDownload(sizes[fmt], `${base}.${EXT[fmt] || fmt}`);
          if (retry.hidden) setToolStatus("cv", "Download Started", { state: "success" });
        } catch (error2) {
          showError2("Download error: " + error2.message);
        }
      });
    })();
  } catch (e) {
    console.error("Convert files failed to init", e);
    throw e;
  }

  // js/app.js
  init_util();
  var PDF_SCRIPTS = [
    PDF_LIB_URL,
    "https://cdn.jsdelivr.net/npm/sortablejs@1.15.2/Sortable.min.js",
    PDF_JS_URL
  ];
  var EPUB_SCRIPTS = [
    JSZIP_URL,
    "./vendor/epub/epubjs-0.3.93.min.js"
  ];
  var _tabLoads = {};
  function loadTabModule(tabName) {
    const tool = tabName === "mr" ? { key: "pdf", prefix: "mr", label: "PDF Tools", scripts: PDF_SCRIPTS, load: () => Promise.resolve().then(() => (init_pdf(), pdf_exports)) } : tabName === "epub" ? { key: "epub", prefix: "epub", label: "Reader", scripts: EPUB_SCRIPTS, sequential: true, load: () => Promise.resolve().then(() => (init_epub(), epub_exports)) } : null;
    if (tool) {
      if (!_tabLoads[tool.key]) {
        setFileToolBusy(tool.prefix, true);
        setToolStatus(tool.prefix);
        _tabLoads[tool.key] = loadScripts(tool.scripts, { sequential: tool.sequential }).then(() => {
          if (tabName === "mr") configurePdfWorker();
          return tool.load();
        }).then(() => {
          setFileToolBusy(tool.prefix, false);
        }).catch((e) => {
          setFileToolBusy(tool.prefix, false, { disabled: true });
          setToolStatus(tool.prefix, `Could not load ${tool.label.toLowerCase()}. Check your connection and retry.`, { state: "error", retry: true });
          delete _tabLoads[tool.key];
          console.error(`${tool.label} failed to load`, e);
        });
      }
      return _tabLoads[tool.key];
    } else if (tabName === "speed") {
      if (!_tabLoads.speed) {
        _tabLoads.speed = Promise.resolve().then(() => __toESM(require_speed())).catch((e) => {
          console.error("Speed load failed", e);
          delete _tabLoads.speed;
        });
      }
    }
  }
  [["mr", "mr"], ["epub", "epub"]].forEach(([prefix, tab2]) => {
    const drop = document.getElementById(`${prefix}Dropzone`);
    ["dragover", "drop"].forEach((type) => drop.addEventListener(type, (e) => {
      if (document.getElementById(`${prefix}FileInput`).disabled) e.preventDefault();
    }));
    document.querySelector(`#${prefix}Status .tool-retry`).addEventListener("click", () => loadTabModule(tab2));
  });
  var themeToggle = document.getElementById("theme-toggle");
  var colorScheme = document.querySelector('meta[name="color-scheme"]');
  var sunIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
  var moonIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
  function setTheme(isLight) {
    const theme2 = isLight ? "light" : "dark";
    document.documentElement.dataset.theme = theme2;
    colorScheme.content = theme2;
    themeToggle.innerHTML = isLight ? moonIcon : sunIcon;
    themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
  }
  var isLightMode = document.documentElement.dataset.theme === "light";
  setTheme(isLightMode);
  themeToggle.addEventListener("click", () => {
    isLightMode = !isLightMode;
    setTheme(isLightMode);
    try {
      localStorage.setItem("knickknacks-theme", isLightMode ? "light" : "dark");
    } catch (e) {
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== "knickknacks-theme" && e.key !== null) return;
    isLightMode = e.newValue === "light";
    setTheme(isLightMode);
  });
  var tabButtons = document.querySelectorAll(".tab-btn");
  var validTabs = ["home", "units", "files", "words", ...Array.from(tabButtons).map((b) => b.dataset.tab)];
  var DEFAULT_TAB = "home";
  function revealActiveTab() {
    const active = document.querySelector(".tab-btn.active");
    const links = active?.closest(".tab-links");
    if (!links || links.clientWidth === 0 || links.scrollWidth <= links.clientWidth) return;
    const buttonRect = active.getBoundingClientRect(), linksRect = links.getBoundingClientRect();
    if (buttonRect.left < linksRect.left + 6 || buttonRect.right > linksRect.right - 6) {
      links.scrollLeft += buttonRect.left - linksRect.left - 6;
    }
  }
  window.addEventListener("resize", () => requestAnimationFrame(revealActiveTab));
  document.fonts.ready.then(revealActiveTab);
  function activateTab(tabName, focusInput) {
    if (!validTabs.includes(tabName)) tabName = DEFAULT_TAB;
    tabButtons.forEach((b) => {
      const active = b.dataset.tab === tabName;
      b.classList.toggle("active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.hidden = p.id !== "tab-" + tabName);
    loadTabModule(tabName);
    if (tabName === "units" && focusInput) document.getElementById("num-in").focus();
    if (tabName === "words" && focusInput) document.getElementById("wcInput").focus();
    requestAnimationFrame(revealActiveTab);
    return tabName;
  }
  function navigateToTab(tabName) {
    if (location.hash.slice(1) === tabName) {
      activateTab(tabName, true);
      return;
    }
    try {
      location.hash = tabName;
    } catch (e) {
      activateTab(tabName, true);
    }
  }
  tabButtons.forEach((btn) => btn.addEventListener("click", () => {
    navigateToTab(btn.dataset.tab);
  }));
  window.addEventListener("hashchange", () => activateTab(location.hash.slice(1), true));
  var startTab = activateTab(location.hash.slice(1), false);
  if (location.hash.slice(1) !== startTab) {
    try {
      history.replaceState(null, "", "#" + startTab);
    } catch (e) {
    }
  }
  document.querySelectorAll(".fs-btn").forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (btn.disabled) return;
    const p = e.target.closest(".panel");
    if (!document.fullscreenElement) {
      p.closest(".tab-panel").requestFullscreen && p.closest(".tab-panel").requestFullscreen();
      document.querySelectorAll(".fs-tip").forEach((t) => t.hidden = true);
    } else {
      document.exitFullscreen && document.exitFullscreen();
    }
  }));
  document.addEventListener("fullscreenchange", () => {
    const fsEl = document.fullscreenElement;
    document.querySelectorAll(".panel.time-panel, .panel.speed-panel").forEach((p) => {
      const btn = p.querySelector(".fs-btn");
      if (fsEl && fsEl.contains(p)) {
        p.classList.add("fs-active");
        if (btn) btn.setAttribute("aria-label", "Exit Fullscreen");
        if (btn) btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
        document.querySelectorAll(".fs-tip").forEach((t) => t.hidden = true);
      } else {
        p.classList.remove("fs-active");
        if (btn) btn.setAttribute("aria-label", "Enter Fullscreen");
        if (btn) btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
      }
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || document.fullscreenElement) return;
    const expanded = document.querySelector(".tab-panel.simple-mode:not([hidden])");
    if (!expanded) return;
    e.preventDefault();
    expanded.click();
  });
  document.addEventListener("click", (e) => {
    const fsEl = document.fullscreenElement;
    if (fsEl?.id === "tab-epub") return;
    if (fsEl && (e.target === fsEl || e.target.matches(".panel.fs-active"))) {
      document.exitFullscreen();
    }
  });
})();
