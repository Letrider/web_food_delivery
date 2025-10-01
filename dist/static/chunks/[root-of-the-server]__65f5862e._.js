(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[turbopack]/browser/dev/hmr-client/hmr-client.ts [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/// <reference path="../../../shared/runtime-types.d.ts" />
/// <reference path="../../runtime/base/dev-globals.d.ts" />
/// <reference path="../../runtime/base/dev-protocol.d.ts" />
/// <reference path="../../runtime/base/dev-extensions.ts" />
__turbopack_context__.s([
    "connect",
    ()=>connect,
    "setHooks",
    ()=>setHooks,
    "subscribeToUpdate",
    ()=>subscribeToUpdate
]);
function connect(param) {
    let { addMessageListener, sendMessage, onUpdateError = console.error } = param;
    addMessageListener((msg)=>{
        switch(msg.type){
            case 'turbopack-connected':
                handleSocketConnected(sendMessage);
                break;
            default:
                try {
                    if (Array.isArray(msg.data)) {
                        for(let i = 0; i < msg.data.length; i++){
                            handleSocketMessage(msg.data[i]);
                        }
                    } else {
                        handleSocketMessage(msg.data);
                    }
                    applyAggregatedUpdates();
                } catch (e) {
                    console.warn('[Fast Refresh] performing full reload\n\n' + "Fast Refresh will perform a full reload when you edit a file that's imported by modules outside of the React rendering tree.\n" + 'You might have a file which exports a React component but also exports a value that is imported by a non-React component file.\n' + 'Consider migrating the non-React component export to a separate file and importing it into both files.\n\n' + 'It is also possible the parent component of the component you edited is a class component, which disables Fast Refresh.\n' + 'Fast Refresh requires at least one parent function component in your React tree.');
                    onUpdateError(e);
                    location.reload();
                }
                break;
        }
    });
    const queued = globalThis.TURBOPACK_CHUNK_UPDATE_LISTENERS;
    if (queued != null && !Array.isArray(queued)) {
        throw new Error('A separate HMR handler was already registered');
    }
    globalThis.TURBOPACK_CHUNK_UPDATE_LISTENERS = {
        push: (param)=>{
            let [chunkPath, callback] = param;
            subscribeToChunkUpdate(chunkPath, sendMessage, callback);
        }
    };
    if (Array.isArray(queued)) {
        for (const [chunkPath, callback] of queued){
            subscribeToChunkUpdate(chunkPath, sendMessage, callback);
        }
    }
}
const updateCallbackSets = new Map();
function sendJSON(sendMessage, message) {
    sendMessage(JSON.stringify(message));
}
function resourceKey(resource) {
    return JSON.stringify({
        path: resource.path,
        headers: resource.headers || null
    });
}
function subscribeToUpdates(sendMessage, resource) {
    sendJSON(sendMessage, {
        type: 'turbopack-subscribe',
        ...resource
    });
    return ()=>{
        sendJSON(sendMessage, {
            type: 'turbopack-unsubscribe',
            ...resource
        });
    };
}
function handleSocketConnected(sendMessage) {
    for (const key of updateCallbackSets.keys()){
        subscribeToUpdates(sendMessage, JSON.parse(key));
    }
}
// we aggregate all pending updates until the issues are resolved
const chunkListsWithPendingUpdates = new Map();
function aggregateUpdates(msg) {
    const key = resourceKey(msg.resource);
    let aggregated = chunkListsWithPendingUpdates.get(key);
    if (aggregated) {
        aggregated.instruction = mergeChunkListUpdates(aggregated.instruction, msg.instruction);
    } else {
        chunkListsWithPendingUpdates.set(key, msg);
    }
}
function applyAggregatedUpdates() {
    if (chunkListsWithPendingUpdates.size === 0) return;
    hooks.beforeRefresh();
    for (const msg of chunkListsWithPendingUpdates.values()){
        triggerUpdate(msg);
    }
    chunkListsWithPendingUpdates.clear();
    finalizeUpdate();
}
function mergeChunkListUpdates(updateA, updateB) {
    let chunks;
    if (updateA.chunks != null) {
        if (updateB.chunks == null) {
            chunks = updateA.chunks;
        } else {
            chunks = mergeChunkListChunks(updateA.chunks, updateB.chunks);
        }
    } else if (updateB.chunks != null) {
        chunks = updateB.chunks;
    }
    let merged;
    if (updateA.merged != null) {
        if (updateB.merged == null) {
            merged = updateA.merged;
        } else {
            // Since `merged` is an array of updates, we need to merge them all into
            // one, consistent update.
            // Since there can only be `EcmascriptMergeUpdates` in the array, there is
            // no need to key on the `type` field.
            let update = updateA.merged[0];
            for(let i = 1; i < updateA.merged.length; i++){
                update = mergeChunkListEcmascriptMergedUpdates(update, updateA.merged[i]);
            }
            for(let i = 0; i < updateB.merged.length; i++){
                update = mergeChunkListEcmascriptMergedUpdates(update, updateB.merged[i]);
            }
            merged = [
                update
            ];
        }
    } else if (updateB.merged != null) {
        merged = updateB.merged;
    }
    return {
        type: 'ChunkListUpdate',
        chunks,
        merged
    };
}
function mergeChunkListChunks(chunksA, chunksB) {
    const chunks = {};
    for (const [chunkPath, chunkUpdateA] of Object.entries(chunksA)){
        const chunkUpdateB = chunksB[chunkPath];
        if (chunkUpdateB != null) {
            const mergedUpdate = mergeChunkUpdates(chunkUpdateA, chunkUpdateB);
            if (mergedUpdate != null) {
                chunks[chunkPath] = mergedUpdate;
            }
        } else {
            chunks[chunkPath] = chunkUpdateA;
        }
    }
    for (const [chunkPath, chunkUpdateB] of Object.entries(chunksB)){
        if (chunks[chunkPath] == null) {
            chunks[chunkPath] = chunkUpdateB;
        }
    }
    return chunks;
}
function mergeChunkUpdates(updateA, updateB) {
    if (updateA.type === 'added' && updateB.type === 'deleted' || updateA.type === 'deleted' && updateB.type === 'added') {
        return undefined;
    }
    if (updateA.type === 'partial') {
        invariant(updateA.instruction, 'Partial updates are unsupported');
    }
    if (updateB.type === 'partial') {
        invariant(updateB.instruction, 'Partial updates are unsupported');
    }
    return undefined;
}
function mergeChunkListEcmascriptMergedUpdates(mergedA, mergedB) {
    const entries = mergeEcmascriptChunkEntries(mergedA.entries, mergedB.entries);
    const chunks = mergeEcmascriptChunksUpdates(mergedA.chunks, mergedB.chunks);
    return {
        type: 'EcmascriptMergedUpdate',
        entries,
        chunks
    };
}
function mergeEcmascriptChunkEntries(entriesA, entriesB) {
    return {
        ...entriesA,
        ...entriesB
    };
}
function mergeEcmascriptChunksUpdates(chunksA, chunksB) {
    if (chunksA == null) {
        return chunksB;
    }
    if (chunksB == null) {
        return chunksA;
    }
    const chunks = {};
    for (const [chunkPath, chunkUpdateA] of Object.entries(chunksA)){
        const chunkUpdateB = chunksB[chunkPath];
        if (chunkUpdateB != null) {
            const mergedUpdate = mergeEcmascriptChunkUpdates(chunkUpdateA, chunkUpdateB);
            if (mergedUpdate != null) {
                chunks[chunkPath] = mergedUpdate;
            }
        } else {
            chunks[chunkPath] = chunkUpdateA;
        }
    }
    for (const [chunkPath, chunkUpdateB] of Object.entries(chunksB)){
        if (chunks[chunkPath] == null) {
            chunks[chunkPath] = chunkUpdateB;
        }
    }
    if (Object.keys(chunks).length === 0) {
        return undefined;
    }
    return chunks;
}
function mergeEcmascriptChunkUpdates(updateA, updateB) {
    if (updateA.type === 'added' && updateB.type === 'deleted') {
        // These two completely cancel each other out.
        return undefined;
    }
    if (updateA.type === 'deleted' && updateB.type === 'added') {
        const added = [];
        const deleted = [];
        var _updateA_modules;
        const deletedModules = new Set((_updateA_modules = updateA.modules) !== null && _updateA_modules !== void 0 ? _updateA_modules : []);
        var _updateB_modules;
        const addedModules = new Set((_updateB_modules = updateB.modules) !== null && _updateB_modules !== void 0 ? _updateB_modules : []);
        for (const moduleId of addedModules){
            if (!deletedModules.has(moduleId)) {
                added.push(moduleId);
            }
        }
        for (const moduleId of deletedModules){
            if (!addedModules.has(moduleId)) {
                deleted.push(moduleId);
            }
        }
        if (added.length === 0 && deleted.length === 0) {
            return undefined;
        }
        return {
            type: 'partial',
            added,
            deleted
        };
    }
    if (updateA.type === 'partial' && updateB.type === 'partial') {
        var _updateA_added, _updateB_added;
        const added = new Set([
            ...(_updateA_added = updateA.added) !== null && _updateA_added !== void 0 ? _updateA_added : [],
            ...(_updateB_added = updateB.added) !== null && _updateB_added !== void 0 ? _updateB_added : []
        ]);
        var _updateA_deleted, _updateB_deleted;
        const deleted = new Set([
            ...(_updateA_deleted = updateA.deleted) !== null && _updateA_deleted !== void 0 ? _updateA_deleted : [],
            ...(_updateB_deleted = updateB.deleted) !== null && _updateB_deleted !== void 0 ? _updateB_deleted : []
        ]);
        if (updateB.added != null) {
            for (const moduleId of updateB.added){
                deleted.delete(moduleId);
            }
        }
        if (updateB.deleted != null) {
            for (const moduleId of updateB.deleted){
                added.delete(moduleId);
            }
        }
        return {
            type: 'partial',
            added: [
                ...added
            ],
            deleted: [
                ...deleted
            ]
        };
    }
    if (updateA.type === 'added' && updateB.type === 'partial') {
        var _updateA_modules1, _updateB_added1;
        const modules = new Set([
            ...(_updateA_modules1 = updateA.modules) !== null && _updateA_modules1 !== void 0 ? _updateA_modules1 : [],
            ...(_updateB_added1 = updateB.added) !== null && _updateB_added1 !== void 0 ? _updateB_added1 : []
        ]);
        var _updateB_deleted1;
        for (const moduleId of (_updateB_deleted1 = updateB.deleted) !== null && _updateB_deleted1 !== void 0 ? _updateB_deleted1 : []){
            modules.delete(moduleId);
        }
        return {
            type: 'added',
            modules: [
                ...modules
            ]
        };
    }
    if (updateA.type === 'partial' && updateB.type === 'deleted') {
        var _updateB_modules1;
        // We could eagerly return `updateB` here, but this would potentially be
        // incorrect if `updateA` has added modules.
        const modules = new Set((_updateB_modules1 = updateB.modules) !== null && _updateB_modules1 !== void 0 ? _updateB_modules1 : []);
        if (updateA.added != null) {
            for (const moduleId of updateA.added){
                modules.delete(moduleId);
            }
        }
        return {
            type: 'deleted',
            modules: [
                ...modules
            ]
        };
    }
    // Any other update combination is invalid.
    return undefined;
}
function invariant(_, message) {
    throw new Error("Invariant: ".concat(message));
}
const CRITICAL = [
    'bug',
    'error',
    'fatal'
];
function compareByList(list, a, b) {
    const aI = list.indexOf(a) + 1 || list.length;
    const bI = list.indexOf(b) + 1 || list.length;
    return aI - bI;
}
const chunksWithIssues = new Map();
function emitIssues() {
    const issues = [];
    const deduplicationSet = new Set();
    for (const [_, chunkIssues] of chunksWithIssues){
        for (const chunkIssue of chunkIssues){
            if (deduplicationSet.has(chunkIssue.formatted)) continue;
            issues.push(chunkIssue);
            deduplicationSet.add(chunkIssue.formatted);
        }
    }
    sortIssues(issues);
    hooks.issues(issues);
}
function handleIssues(msg) {
    const key = resourceKey(msg.resource);
    let hasCriticalIssues = false;
    for (const issue of msg.issues){
        if (CRITICAL.includes(issue.severity)) {
            hasCriticalIssues = true;
        }
    }
    if (msg.issues.length > 0) {
        chunksWithIssues.set(key, msg.issues);
    } else if (chunksWithIssues.has(key)) {
        chunksWithIssues.delete(key);
    }
    emitIssues();
    return hasCriticalIssues;
}
const SEVERITY_ORDER = [
    'bug',
    'fatal',
    'error',
    'warning',
    'info',
    'log'
];
const CATEGORY_ORDER = [
    'parse',
    'resolve',
    'code generation',
    'rendering',
    'typescript',
    'other'
];
function sortIssues(issues) {
    issues.sort((a, b)=>{
        const first = compareByList(SEVERITY_ORDER, a.severity, b.severity);
        if (first !== 0) return first;
        return compareByList(CATEGORY_ORDER, a.category, b.category);
    });
}
const hooks = {
    beforeRefresh: ()=>{},
    refresh: ()=>{},
    buildOk: ()=>{},
    issues: (_issues)=>{}
};
function setHooks(newHooks) {
    Object.assign(hooks, newHooks);
}
function handleSocketMessage(msg) {
    sortIssues(msg.issues);
    handleIssues(msg);
    switch(msg.type){
        case 'issues':
            break;
        case 'partial':
            // aggregate updates
            aggregateUpdates(msg);
            break;
        default:
            // run single update
            const runHooks = chunkListsWithPendingUpdates.size === 0;
            if (runHooks) hooks.beforeRefresh();
            triggerUpdate(msg);
            if (runHooks) finalizeUpdate();
            break;
    }
}
function finalizeUpdate() {
    hooks.refresh();
    hooks.buildOk();
    // This is used by the Next.js integration test suite to notify it when HMR
    // updates have been completed.
    // TODO: Only run this in test environments (gate by `process.env.__NEXT_TEST_MODE`)
    if (globalThis.__NEXT_HMR_CB) {
        globalThis.__NEXT_HMR_CB();
        globalThis.__NEXT_HMR_CB = null;
    }
}
function subscribeToChunkUpdate(chunkListPath, sendMessage, callback) {
    return subscribeToUpdate({
        path: chunkListPath
    }, sendMessage, callback);
}
function subscribeToUpdate(resource, sendMessage, callback) {
    const key = resourceKey(resource);
    let callbackSet;
    const existingCallbackSet = updateCallbackSets.get(key);
    if (!existingCallbackSet) {
        callbackSet = {
            callbacks: new Set([
                callback
            ]),
            unsubscribe: subscribeToUpdates(sendMessage, resource)
        };
        updateCallbackSets.set(key, callbackSet);
    } else {
        existingCallbackSet.callbacks.add(callback);
        callbackSet = existingCallbackSet;
    }
    return ()=>{
        callbackSet.callbacks.delete(callback);
        if (callbackSet.callbacks.size === 0) {
            callbackSet.unsubscribe();
            updateCallbackSets.delete(key);
        }
    };
}
function triggerUpdate(msg) {
    const key = resourceKey(msg.resource);
    const callbackSet = updateCallbackSets.get(key);
    if (!callbackSet) {
        return;
    }
    for (const callback of callbackSet.callbacks){
        callback(msg);
    }
    if (msg.type === 'notFound') {
        // This indicates that the resource which we subscribed to either does not exist or
        // has been deleted. In either case, we should clear all update callbacks, so if a
        // new subscription is created for the same resource, it will send a new "subscribe"
        // message to the server.
        // No need to send an "unsubscribe" message to the server, it will have already
        // dropped the update stream before sending the "notFound" message.
        updateCallbackSets.delete(key);
    }
}
}),
"[next]/internal/font/google/rubik_29d59658.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "className": "rubik_29d59658-module__d03Lkq__className",
  "variable": "rubik_29d59658-module__d03Lkq__variable",
});
}),
"[next]/internal/font/google/rubik_29d59658.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[next]/internal/font/google/rubik_29d59658.module.css [client] (css module)");
;
const fontData = {
    className: __TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].className,
    style: {
        fontFamily: "'Rubik', 'Rubik Fallback'",
        fontStyle: "normal"
    }
};
if (__TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].variable != null) {
    fontData.variable = __TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].variable;
}
const __TURBOPACK__default__export__ = fontData;
}),
"[project]/src/styles/Home.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
});
}),
"[project]/src/components/UI/Header/Header.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "active": "Header-module-scss-module__xPBh0q__active",
  "block": "Header-module-scss-module__xPBh0q__block",
  "cartIconContainer": "Header-module-scss-module__xPBh0q__cartIconContainer",
  "header": "Header-module-scss-module__xPBh0q__header",
  "iconsBlock": "Header-module-scss-module__xPBh0q__iconsBlock",
  "signUp": "Header-module-scss-module__xPBh0q__signUp",
});
}),
"[project]/src/components/UI/Icons/SearchIcon/SearchIcon.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
});
}),
"[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "SearchIcon",
    ()=>SearchIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SearchIcon$2f$SearchIcon$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/SearchIcon/SearchIcon.module.scss [client] (css module)");
;
;
const SearchIcon = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SearchIcon$2f$SearchIcon$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['Search'],
        width: "24",
        height: "24",
        viewBox: "0 0 24 24",
        fill: "none",
        xmlns: "http://www.w3.org/2000/svg",
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
            id: "Iconly/Light/Search",
            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                id: "Search",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("ellipse", {
                        id: "Ellipse_739",
                        cx: "11.7659",
                        cy: "11.8413",
                        rx: "8.98856",
                        ry: "8.88424",
                        stroke: "#363853",
                        "stroke-width": "1.5",
                        "stroke-linecap": "round",
                        "stroke-linejoin": "round"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx",
                        lineNumber: 9,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        id: "Line_181",
                        d: "M18.0195 18.4824L21.5436 21.9565",
                        stroke: "#363853",
                        "stroke-width": "1.5",
                        "stroke-linecap": "round",
                        "stroke-linejoin": "round"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx",
                        lineNumber: 10,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx",
                lineNumber: 8,
                columnNumber: 5
            }, ("TURBOPACK compile-time value", void 0))
        }, void 0, false, {
            fileName: "[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx",
            lineNumber: 7,
            columnNumber: 4
        }, ("TURBOPACK compile-time value", void 0))
    }, void 0, false, {
        fileName: "[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx",
        lineNumber: 6,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = SearchIcon;
var _c;
__turbopack_context__.k.register(_c, "SearchIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/CartIcon/CartIcon.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "Cart": "CartIcon-module-scss-module__inpjgW__Cart",
});
}),
"[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$CartIcon$2f$CartIcon$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/CartIcon/CartIcon.module.scss [client] (css module)");
;
;
const CartIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: "".concat(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$CartIcon$2f$CartIcon$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['Cart'], " ").concat(className),
        xmlns: "http://www.w3.org/2000/svg",
        width: "21",
        height: "20",
        viewBox: "0 0 21 20",
        fill: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M1 1.17578L3.08 1.5316L4.04301 12.8715C4.12001 13.7976 4.90301 14.5082 5.84301 14.5053H16.752C17.649 14.5072 18.41 13.8549 18.537 12.9772L19.486 6.49532C19.592 5.77083 19.083 5.09872 18.351 4.99395C18.287 4.98505 3.414 4.98011 3.414 4.98011",
                stroke: "#363853",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx",
                lineNumber: 11,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M12.375 8.63312H15.1479",
                stroke: "#363853",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                "fill-rule": "evenodd",
                "clip-rule": "evenodd",
                d: "M5.40332 17.9316C5.70429 17.9316 5.94727 18.1729 5.94727 18.4696C5.94727 18.7673 5.70429 19.0085 5.40332 19.0085C5.10235 19.0085 4.85938 18.7673 4.85938 18.4696C4.85938 18.1729 5.10235 17.9316 5.40332 17.9316Z",
                fill: "#363853",
                stroke: "#363853",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx",
                lineNumber: 13,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                "fill-rule": "evenodd",
                "clip-rule": "evenodd",
                d: "M16.6846 17.9316C16.9856 17.9316 17.2296 18.1729 17.2296 18.4696C17.2296 18.7673 16.9856 19.0085 16.6846 19.0085C16.3836 19.0085 16.1406 18.7673 16.1406 18.4696C16.1406 18.1729 16.3836 17.9316 16.6846 17.9316Z",
                fill: "#363853",
                stroke: "#363853",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx",
                lineNumber: 14,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx",
        lineNumber: 10,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = CartIcon;
const __TURBOPACK__default__export__ = CartIcon;
var _c;
__turbopack_context__.k.register(_c, "CartIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Button/Button.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "button": "Button-module-scss-module__yP-Rqa__button",
});
}),
"[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.module.scss [client] (css module)");
;
;
const Button = (param)=>{
    let { isActive, className, children, onClick, ...props } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
        className: "".concat(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['button'], " ").concat(isActive ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : '', " ").concat(className),
        onClick: onClick,
        ...props,
        children: children
    }, void 0, false, {
        fileName: "[project]/src/components/UI/Button/Button.tsx",
        lineNumber: 13,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Button;
const __TURBOPACK__default__export__ = Button;
var _c;
__turbopack_context__.k.register(_c, "Button");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Header/Header.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Header/Header.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SearchIcon$2f$SearchIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/SearchIcon/SearchIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$CartIcon$2f$CartIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/CartIcon/CartIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/framer-motion/dist/es/render/components/motion/proxy.mjs [client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature();
;
;
;
;
;
;
const Header = ()=>{
    _s();
    const currentRoute = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$client$5d$__$28$ecmascript$29$__["usePathname"])();
    console.log('c', currentRoute);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].header, {
        initial: {
            opacity: 0,
            y: -200
        },
        animate: {
            opacity: 1,
            y: 0
        },
        transition: {
            duration: 1.2,
            delay: 0.2
        },
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['header'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                        children: "E"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Header/Header.tsx",
                        lineNumber: 19,
                        columnNumber: 8
                    }, ("TURBOPACK compile-time value", void 0)),
                    "Food"
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Header/Header.tsx",
                lineNumber: 19,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['block'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("ul", {
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                className: "".concat(currentRoute == '/' ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
                                children: "Home"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 22,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                className: "".concat(currentRoute == '/service' ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
                                children: "Service"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 23,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                className: "".concat(currentRoute == '/top' ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
                                children: "Top cities"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 24,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                className: "".concat(currentRoute == '/contract' ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
                                children: "Contract"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 25,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Header/Header.tsx",
                        lineNumber: 21,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['iconsBlock'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SearchIcon$2f$SearchIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["SearchIcon"], {}, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 28,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['cartIconContainer'],
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$CartIcon$2f$CartIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                    className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['cartIcon']
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Header/Header.tsx",
                                    lineNumber: 30,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Header/Header.tsx",
                                lineNumber: 29,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Header/Header.tsx",
                        lineNumber: 27,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['signUp'],
                        onClick: ()=>{},
                        children: "Sign Up"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Header/Header.tsx",
                        lineNumber: 34,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Header/Header.tsx",
                lineNumber: 20,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Header/Header.tsx",
        lineNumber: 14,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_s(Header, "UW+tdl+B19+KyYR4BSU3h77hwfc=", false, function() {
    return [
        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$client$5d$__$28$ecmascript$29$__["usePathname"]
    ];
});
_c = Header;
const __TURBOPACK__default__export__ = Header;
var _c;
__turbopack_context__.k.register(_c, "Header");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/orderGuy.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/orderGuy.1a606d5e.png");}),
"[project]/src/assets/orderGuy.png.mjs { IMAGE => \"[project]/src/assets/orderGuy.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/orderGuy.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 1466,
    height: 1363,
    blurWidth: 8,
    blurHeight: 7,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAHCAYAAAA1WQxeAAAA8klEQVR42gHnABj/AAAAAAAHBwcEGyQoHCssLDxlTkCQCwkHDgsGBAgCAQECAAQEBAFVU1JJfHx3bkQ+PlmaeWnbRTUdVg4IBgoCAQEBAAEBAQApIx4tnYZRumpeWrWeiYP8k31ZvUpFPz1CQUAxAAAAAAAlIBQtnYI0zzwyJ8dVUFX5kH1N1Y+KgYWGhINnAAEBAAE6MRlDnYEsxSsiGr15ZDD5uZ01+3ZoKIoIBwUGAA8NBheGczO3jW4ltF9JL7ihfinz07A3+ZiFLakODAUPAAYFBRJFPjqTIRsWP1JDK25FOBtgQDclcRYTCyEBAQABEUg+0lZBVzsAAAAASUVORK5CYII="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/First/First.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "buttonExplore": "First-module-scss-module__v5vfGa__buttonExplore",
  "buttonsContainer": "First-module-scss-module__v5vfGa__buttonsContainer",
  "img": "First-module-scss-module__v5vfGa__img",
  "imgContainer": "First-module-scss-module__v5vfGa__imgContainer",
  "link": "First-module-scss-module__v5vfGa__link",
  "section": "First-module-scss-module__v5vfGa__section",
  "textContainer": "First-module-scss-module__v5vfGa__textContainer",
});
}),
"[project]/src/components/Sections/First/First.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Header/Header.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/image.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/orderGuy.png.mjs { IMAGE => "[project]/src/assets/orderGuy.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/Sections/First/First.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$link$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/link.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/framer-motion/dist/es/render/components/motion/proxy.mjs [client] (ecmascript)");
;
;
;
;
;
;
;
;
const First = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['section'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Header$2f$Header$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {}, void 0, false, {
                fileName: "[project]/src/components/Sections/First/First.tsx",
                lineNumber: 13,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['textContainer'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].h1, {
                        initial: {
                            opacity: 0,
                            x: -200
                        },
                        animate: {
                            opacity: 1,
                            x: 0
                        },
                        transition: {
                            duration: 0.8
                        },
                        children: [
                            "Super Fast ",
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                children: [
                                    "Food ",
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("br", {}, void 0, false, {
                                        fileName: "[project]/src/components/Sections/First/First.tsx",
                                        lineNumber: 20,
                                        columnNumber: 28
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    " Delivery"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Sections/First/First.tsx",
                                lineNumber: 20,
                                columnNumber: 17
                            }, ("TURBOPACK compile-time value", void 0)),
                            " Service"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/First/First.tsx",
                        lineNumber: 15,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].p, {
                        initial: {
                            opacity: 0,
                            x: -200
                        },
                        animate: {
                            opacity: 1,
                            x: 0
                        },
                        transition: {
                            duration: 0.8,
                            delay: 0.2
                        },
                        children: [
                            "We provide super fast-delivery service. Let’s use our",
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("br", {}, void 0, false, {
                                fileName: "[project]/src/components/Sections/First/First.tsx",
                                lineNumber: 27,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            "services right now and get discounts of up to 50%"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/First/First.tsx",
                        lineNumber: 22,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].div, {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['buttonsContainer'],
                        initial: {
                            opacity: 0,
                            x: -200
                        },
                        animate: {
                            opacity: 1,
                            x: 0
                        },
                        transition: {
                            duration: 0.8,
                            delay: 0.4
                        },
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['buttonExplore'],
                                children: "Explore Food"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/First/First.tsx",
                                lineNumber: 35,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$link$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                href: '#',
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['link'],
                                children: "Download App"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/First/First.tsx",
                                lineNumber: 38,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/First/First.tsx",
                        lineNumber: 29,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Sections/First/First.tsx",
                lineNumber: 14,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].div, {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['imgContainer'],
                initial: {
                    opacity: 0,
                    x: 150
                },
                animate: {
                    opacity: 1,
                    x: 0
                },
                transition: {
                    duration: 0.8
                },
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$orderGuy$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
                    alt: "orderGuy",
                    className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['img']
                }, void 0, false, {
                    fileName: "[project]/src/components/Sections/First/First.tsx",
                    lineNumber: 49,
                    columnNumber: 5
                }, ("TURBOPACK compile-time value", void 0))
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/First/First.tsx",
                lineNumber: 43,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/Sections/First/First.tsx",
        lineNumber: 12,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = First;
const __TURBOPACK__default__export__ = First;
var _c;
__turbopack_context__.k.register(_c, "First");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Second/Second.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "buttonExplore": "Second-module-scss-module__NDYgvG__buttonExplore",
  "buttonsContainer": "Second-module-scss-module__NDYgvG__buttonsContainer",
  "dishes": "Second-module-scss-module__NDYgvG__dishes",
  "headerText": "Second-module-scss-module__NDYgvG__headerText",
  "img": "Second-module-scss-module__NDYgvG__img",
  "link": "Second-module-scss-module__NDYgvG__link",
  "section": "Second-module-scss-module__NDYgvG__section",
  "swipes": "Second-module-scss-module__NDYgvG__swipes",
  "tabs": "Second-module-scss-module__NDYgvG__tabs",
  "textContainer": "Second-module-scss-module__NDYgvG__textContainer",
});
}),
"[project]/src/components/UI/DishTab/DishTab.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "active": "DishTab-module-scss-module__AWYWHW__active",
  "activeIcon": "DishTab-module-scss-module__AWYWHW__activeIcon",
  "tab": "DishTab-module-scss-module__AWYWHW__tab",
});
}),
"[project]/src/components/UI/DishTab/DishTab.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DishTab",
    ()=>DishTab
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/DishTab/DishTab.module.scss [client] (css module)");
;
;
const DishTab = (param)=>{
    let { Icon, id, title, isActive, onClick } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        onClick: onClick,
        className: "".concat(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['tab'], " ").concat(isActive ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(Icon, {
                className: isActive ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['activeIcon'] : ''
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishTab/DishTab.tsx",
                lineNumber: 16,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                children: title
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishTab/DishTab.tsx",
                lineNumber: 17,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/DishTab/DishTab.tsx",
        lineNumber: 15,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = DishTab;
var _c;
__turbopack_context__.k.register(_c, "DishTab");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/DishItem/DishItem.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "button": "DishItem-module-scss-module__JarUGG__button",
  "img": "DishItem-module-scss-module__JarUGG__img",
  "item": "DishItem-module-scss-module__JarUGG__item",
});
}),
"[project]/src/components/UI/DishItem/DishItem.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DishItem",
    ()=>DishItem
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/DishItem/DishItem.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/image.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
;
;
;
;
const DishItem = (param)=>{
    let { Icon, id, price, title, isActive, onClick } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: "".concat(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['item'], " ").concat(isActive ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['active'] : ''),
        onClick: onClick,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['img'],
                src: Icon,
                alt: title
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishItem/DishItem.tsx",
                lineNumber: 19,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                children: title
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishItem/DishItem.tsx",
                lineNumber: 20,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                children: price
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishItem/DishItem.tsx",
                lineNumber: 21,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['button'],
                children: "Add to Cart"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/DishItem/DishItem.tsx",
                lineNumber: 22,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/DishItem/DishItem.tsx",
        lineNumber: 18,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = DishItem;
var _c;
__turbopack_context__.k.register(_c, "DishItem");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/BurgerIcon/BurgerIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "BurgerIcon",
    ()=>BurgerIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
;
const BurgerIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: className,
        xmlns: "http://www.w3.org/2000/svg",
        width: "44",
        height: "39",
        viewBox: "0 0 44 39",
        fill: "none",
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
            d: "M44 19.3359C44 17.6467 42.9108 16.2079 41.3982 15.6825C41.1658 10.4417 39.2092 6.41987 35.573 3.71723C32.2543 1.25065 27.6878 0 22 0C16.3122 0 11.7457 1.25065 8.42703 3.71731C4.79084 6.41987 2.83422 10.4418 2.60176 15.6826C1.08917 16.2079 0 17.6467 0 19.3359C0 20.3257 0.374172 21.2293 0.987852 21.9141C0.374172 22.5988 0 23.5024 0 24.4922C0 26.1918 1.10258 27.6378 2.6296 28.1551C3.18252 34.0454 8.18967 38.6719 14.2656 38.6719H29.7344C35.8103 38.6719 40.8175 34.0454 41.3704 28.1551C42.8974 27.6378 44 26.1918 44 24.4922C44 23.5024 43.6258 22.5988 43.0121 21.9141C43.6258 21.2293 44 20.3257 44 19.3359V19.3359ZM22 2.57812C29.3933 2.57812 38.1513 4.85719 38.8034 15.4688H5.19655C5.84873 4.85719 14.6067 2.57812 22 2.57812ZM3.86719 18.0469H40.1328C40.8436 18.0469 41.4219 18.6251 41.4219 19.3359C41.4219 20.0467 40.8436 20.625 40.1328 20.625H3.86719C3.1564 20.625 2.57812 20.0467 2.57812 19.3359C2.57812 18.6251 3.1564 18.0469 3.86719 18.0469ZM29.7344 36.0938H14.2656C9.68455 36.0938 5.88302 32.7265 5.24958 28.3594H6.44531C7.30709 28.3594 7.57943 28.6525 8.12187 29.2366C8.78857 29.9545 9.70166 30.9375 11.6875 30.9375C13.6874 30.9375 14.5766 29.9444 15.226 29.2193C15.7387 28.6468 15.996 28.3594 16.8438 28.3594C17.6915 28.3594 17.9488 28.6468 18.4615 29.2193C19.1109 29.9444 20.0001 30.9375 22 30.9375C23.9999 30.9375 24.8891 29.9444 25.5385 29.2193C26.0512 28.6468 26.3085 28.3594 27.1562 28.3594C28.004 28.3594 28.2613 28.6468 28.774 29.2193C29.4234 29.9444 30.3126 30.9375 32.3125 30.9375C34.3124 30.9375 35.2016 29.9444 35.851 29.2193C36.3637 28.6468 36.621 28.3594 37.4688 28.3594H38.7504C38.117 32.7265 34.3154 36.0938 29.7344 36.0938ZM40.1328 25.7812H37.4688C35.4689 25.7812 34.5796 26.7743 33.9303 27.4995C33.4176 28.072 33.1603 28.3594 32.3125 28.3594C31.4647 28.3594 31.2074 28.072 30.6947 27.4995C30.0454 26.7743 29.1561 25.7812 27.1562 25.7812C25.1564 25.7812 24.2671 26.7743 23.6178 27.4995C23.1051 28.072 22.8478 28.3594 22 28.3594C21.1522 28.3594 20.8949 28.072 20.3822 27.4995C19.7329 26.7743 18.8436 25.7812 16.8438 25.7812C14.8439 25.7812 13.9546 26.7743 13.3053 27.4995C12.7926 28.072 12.5353 28.3594 11.6875 28.3594C10.8257 28.3594 10.5534 28.0662 10.0109 27.4821C9.34424 26.7643 8.43116 25.7812 6.44531 25.7812H3.86719C3.1564 25.7812 2.57812 25.203 2.57812 24.4922C2.57812 23.7814 3.1564 23.2031 3.86719 23.2031H40.1328C40.8436 23.2031 41.4219 23.7814 41.4219 24.4922C41.4219 25.203 40.8436 25.7812 40.1328 25.7812Z",
            fill: "#363853"
        }, void 0, false, {
            fileName: "[project]/src/components/UI/Icons/BurgerIcon/BurgerIcon.tsx",
            lineNumber: 12,
            columnNumber: 4
        }, ("TURBOPACK compile-time value", void 0))
    }, void 0, false, {
        fileName: "[project]/src/components/UI/Icons/BurgerIcon/BurgerIcon.tsx",
        lineNumber: 11,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = BurgerIcon;
var _c;
__turbopack_context__.k.register(_c, "BurgerIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "PizzaIcon",
    ()=>PizzaIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
;
const PizzaIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: className,
        xmlns: "http://www.w3.org/2000/svg",
        width: "63",
        height: "63",
        viewBox: "0 0 63 63",
        fill: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                "clip-path": "url(#clip0_1786_7132)",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M61.8698 31.1194C61.8676 31.4492 61.6769 31.7494 61.3787 31.8903L27.1396 48.1306C26.799 49.5437 25.8123 50.7814 24.3698 51.3791C21.9751 52.371 19.2198 51.2298 18.2278 48.835C15.8889 43.1881 14.7029 37.2259 14.7029 31.1139C14.7029 25.0018 15.8888 19.0396 18.2278 13.3927C18.4707 12.8063 18.8192 12.2952 19.2424 11.872C20.5474 10.5671 22.5615 10.0996 24.3698 10.8487C25.5865 11.3527 26.4788 12.3124 26.933 13.4483L61.3887 30.3422C61.6849 30.4875 61.8719 30.7895 61.8698 31.1194ZM31.0336 44.3813L34.6622 42.6601C34.6417 42.0114 34.3342 41.3977 33.807 40.9932C33.3428 40.6371 32.7676 40.483 32.1875 40.5593C31.6074 40.6356 31.0922 40.9332 30.7356 41.3976C30.3795 41.8617 30.2254 42.4367 30.3017 43.0169C30.3721 43.5514 30.6307 44.0308 31.0336 44.3813ZM23.7121 12.4367C22.1929 11.8074 20.4449 12.5316 19.8159 14.0507C15.2581 25.054 15.2582 37.1738 19.8159 48.1773C20.1207 48.9131 20.6938 49.4862 21.4297 49.7911C22.1656 50.0959 22.9761 50.0959 23.712 49.7911C24.4479 49.4863 25.021 48.9131 25.3258 48.1773C25.6306 47.4414 25.6306 46.6309 25.3258 45.895C23.3749 41.1851 22.3857 36.212 22.3857 31.1139C22.3857 26.0158 23.3749 21.0428 25.3258 16.3329C25.9552 14.8138 25.2312 13.0659 23.7121 12.4367ZM47.5383 25.4655C47.4846 25.5218 47.4327 25.58 47.3849 25.6421C47.0288 26.1063 46.8747 26.6813 46.9511 27.2614C47.0275 27.8414 47.3252 28.3571 47.7893 28.7133C48.7475 29.4485 50.1249 29.2672 50.8606 28.3089C51.0875 28.0132 51.2315 27.6665 51.2865 27.3031L47.5383 25.4655ZM52.872 28.0807C52.7372 28.538 52.5193 28.9707 52.2242 29.3552C50.9123 31.066 48.4531 31.3891 46.7429 30.0768C45.9146 29.4412 45.3833 28.521 45.247 27.4857C45.1157 26.4885 45.3669 25.5001 45.9537 24.6885L41.2142 22.3646L40.891 24.8195C40.829 25.2898 40.3974 25.6213 39.9268 25.5593C39.4563 25.4973 39.1251 25.0656 39.187 24.5951L39.5858 21.5661L27.2593 15.5221C27.2249 16.0147 27.1132 16.5098 26.9141 16.9904C23.1416 26.0981 23.1416 36.1295 26.9141 45.2369C27.0454 45.5537 27.1381 45.8768 27.1967 46.2012L29.4042 45.1542C28.9708 44.6071 28.6913 43.9512 28.5978 43.2412C28.4615 42.206 28.7366 41.1796 29.3722 40.3513C29.4787 40.2125 29.593 40.0822 29.7146 39.9605C30.3191 39.356 31.1014 38.9687 31.9632 38.8552C32.9986 38.7189 34.0249 38.9939 34.8534 39.6296C35.5971 40.2003 36.0946 41.0046 36.2895 41.8883L46.5366 37.0278L46.1317 36.0504C45.9947 35.7194 46.0796 35.3519 46.3181 35.1134C46.3955 35.0359 46.4892 34.9721 46.5968 34.9275C47.0352 34.7459 47.538 34.9542 47.7196 35.3926L48.0915 36.2902L59.032 31.1009L52.872 28.0807Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 13,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M21.3729 39.3607C21.374 39.3653 21.3766 39.3781 21.3775 39.3828C21.4705 39.848 21.1689 40.2995 20.7038 40.3928C20.2394 40.486 19.7872 40.1849 19.6924 39.7212C19.63 39.426 19.7272 39.1338 19.9261 38.9349C20.0386 38.8224 20.1837 38.7398 20.3506 38.7035C20.8144 38.6027 21.2721 38.8969 21.3729 39.3607Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 14,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M21.959 41.7943C22.4051 43.4247 22.9594 45.0437 23.6064 46.606C23.7882 47.0445 23.5796 47.5473 23.1413 47.7287C22.7028 47.9104 22.2002 47.7021 22.0186 47.2636C21.344 45.635 20.7663 43.9474 20.3013 42.2479C20.2169 41.9392 20.3118 41.6238 20.5229 41.4127C20.625 41.3106 20.7542 41.2329 20.9033 41.1921C21.3611 41.067 21.8338 41.3365 21.959 41.7943Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 15,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M42.3513 35.4328C42.2468 35.5692 42.1325 35.6995 42.0117 35.8203C40.6313 37.2008 38.4209 37.3445 36.8702 36.1545C35.1601 34.8423 34.8363 32.3835 36.1485 30.6734C36.253 30.5371 36.3673 30.4067 36.4881 30.2859C37.8685 28.9055 40.0789 28.7618 41.6297 29.9518C43.3397 31.264 43.6635 33.7228 42.3513 35.4328ZM40.5834 31.3153C39.7144 30.6485 38.4764 30.7285 37.7035 31.5013C37.6356 31.5693 37.5711 31.6427 37.5121 31.7197C36.7768 32.678 36.9583 34.0557 37.9166 34.791C38.7855 35.4577 40.0235 35.3778 40.7963 34.6049C40.8643 34.537 40.9287 34.4635 40.9877 34.3865C41.7229 33.4282 41.5416 32.0505 40.5834 31.3153Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 16,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M34.6368 28.0321C34.5322 28.1686 34.418 28.2988 34.2972 28.4196C32.9167 29.8001 30.7063 29.9438 29.1556 28.7538C28.3271 28.1182 27.7959 27.198 27.6595 26.1627C27.5232 25.1275 27.7982 24.1011 28.4338 23.2726C28.5383 23.1364 28.6526 23.0062 28.7734 22.8854C30.1538 21.505 32.3643 21.3612 33.9151 22.5512C35.6251 23.8632 35.9488 26.322 34.6368 28.0321ZM32.8688 23.9146C31.9998 23.2478 30.7617 23.3278 29.9888 24.1006C29.921 24.1685 29.8565 24.242 29.7975 24.3189C29.4414 24.7832 29.2873 25.3583 29.3637 25.9383C29.44 26.5184 29.7377 27.034 30.2019 27.3902C31.0709 28.057 32.309 27.977 33.0818 27.2042C33.1497 27.1363 33.2142 27.0628 33.2732 26.9858C34.0083 26.0277 33.8269 24.6499 32.8688 23.9146Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 17,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M33.1434 34.5572L31.5216 36.6708C31.2332 37.0476 30.6932 37.1185 30.3167 36.8296C29.9401 36.5407 29.8691 36.0012 30.158 35.6247L31.7798 33.511C31.8031 33.4805 31.8282 33.4521 31.8546 33.4257C32.1548 33.1254 32.6386 33.0868 32.9846 33.3524C33.3612 33.6411 33.4323 34.1806 33.1434 34.5572Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 18,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M27.7145 31.021L28.8028 32.4391C29.0918 32.8157 29.0209 33.3552 28.6442 33.644C28.2676 33.933 27.7283 33.862 27.4393 33.4854L26.3511 32.0672C26.0854 31.7211 26.124 31.2374 26.4243 30.9371C26.4507 30.9107 26.4792 30.8856 26.5096 30.8624C26.8862 30.5734 27.4255 30.6444 27.7145 31.021Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 19,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("defs", {
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("clipPath", {
                    id: "clip0_1786_7132",
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("rect", {
                        width: "44",
                        height: "44",
                        fill: "white",
                        transform: "matrix(0.707107 -0.707107 -0.707107 -0.707107 31.1133 62.2266)"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                        lineNumber: 23,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0))
                }, void 0, false, {
                    fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                    lineNumber: 22,
                    columnNumber: 5
                }, ("TURBOPACK compile-time value", void 0))
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
                lineNumber: 21,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx",
        lineNumber: 11,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = PizzaIcon;
var _c;
__turbopack_context__.k.register(_c, "PizzaIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "SandwichIcon",
    ()=>SandwichIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
;
const SandwichIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: className,
        xmlns: "http://www.w3.org/2000/svg",
        width: "44",
        height: "44",
        viewBox: "0 0 44 44",
        fill: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                "clip-path": "url(#clip0_1786_7223)",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M41.8 6.60001H40.3333V5.13332C40.3333 3.91833 39.3483 2.93332 38.1333 2.93332H36.3865L35.3254 0.81109C35.0787 0.312481 34.5697 -0.00222256 34.0135 1.18199e-05H33C32.19 1.18199e-05 31.5333 0.65666 31.5333 1.46671V2.9334H23.4666C22.2515 2.9334 21.2666 3.91833 21.2666 5.1334V6.60001H19.8C18.585 6.60001 17.6 7.58503 17.6 8.80001V10.2667C17.6 11.0768 18.2567 11.7334 19.0667 11.7334H19.1445L20.0025 19.3102L16.4692 18.48C16.291 18.2058 16.1025 17.9337 15.8929 17.6667L14.6462 12.3009C14.5692 11.9691 14.274 11.7341 13.9334 11.7333H9.71962C7.73154 9.9814 5.38193 9.18939 3.60947 9.71078L2.53293 8.53747C2.1261 8.09335 1.48698 7.94734 0.9277 8.17078C0.367474 8.38665 -0.00154203 8.92565 4.84458e-06 9.52601V41.8147C0.00163766 43.0209 0.979091 43.9984 2.18531 44H38.1333C38.5061 43.9998 38.8193 43.7199 38.8615 43.3496L42.4542 11.7333H42.5334C43.3434 11.7333 44.0001 11.0767 44.0001 10.2666V8.80001C44 7.58503 43.0151 6.60001 41.8 6.60001ZM33 1.46671H34.0135L34.7468 2.9334H33V1.46671ZM22.7333 5.13332C22.7333 4.72829 23.0617 4.40001 23.4666 4.40001H38.1333C38.5383 4.40001 38.8666 4.72829 38.8666 5.13332V6.60001H22.7333V5.13332ZM20.68 20.9733L20.7262 20.9821L21.3188 21.1228L21.7162 25.2845C20.5645 24.4692 19.1864 24.0348 17.7753 24.0422C18.047 22.7484 17.9032 21.4018 17.3646 20.1945L20.68 20.9733ZM22.1129 27.4597L22.1225 27.4678C22.3881 27.7136 22.6403 27.9735 22.8778 28.2466C23.7502 29.2201 24.3917 30.3779 24.7544 31.6338C24.8783 32.0712 24.9422 32.5234 24.9443 32.978L18.095 25.5082C19.6184 25.6788 21.037 26.3678 22.1129 27.4597ZM14.3851 18.1398V18.1383C15.9676 19.957 16.7046 22.1416 16.3549 23.6097L8.8917 15.4734C10.3972 15.1368 12.6867 16.1942 14.3851 18.1398ZM13.3467 13.2L13.9334 15.697C13.344 15.2372 12.7017 14.8497 12.0202 14.5428C11.7429 14.0739 11.433 13.6252 11.0925 13.2H13.3467ZM9.66024 13.7456H9.66316C9.724 13.8153 9.77393 13.8923 9.83254 13.9656C9.1441 13.9022 8.45093 14.0187 7.821 14.3037L4.80623 11.0162C6.28032 11.0374 8.20386 12.0743 9.66024 13.7456ZM30.7371 42.1026C30.6236 42.3638 30.3661 42.5329 30.0813 42.5334H23.4666H2.18531C1.78836 42.5334 1.46661 42.2117 1.46661 41.8147L1.45338 9.5334L16.1722 25.5816V25.5853L24.8167 35.0094L24.8262 35.0204L29.568 40.1919C29.5848 40.2139 29.6025 40.2359 29.6215 40.2571L30.6049 41.3292C30.7988 41.5378 30.8506 41.8414 30.7371 42.1026ZM26.1976 34.3449C26.3319 33.907 26.4001 33.4514 26.4 32.9934C26.7853 33.3183 27.1442 33.6732 27.4736 34.0546C27.8833 34.5227 28.247 35.029 28.5597 35.5667C28.9879 36.2868 29.2907 37.0743 29.4551 37.8958L26.1976 34.3449ZM37.4785 42.5334H32.1362C32.4108 41.7735 32.2366 40.9239 31.6852 40.3334L30.9467 39.5267C31.0916 38.2991 30.8936 37.0553 30.3747 35.9334H38.2287L37.4785 42.5334ZM38.3952 34.4667H29.5952C29.2941 33.9837 28.9568 33.5243 28.5861 33.0924C27.8644 32.2547 27.0171 31.5341 26.0744 30.9562C25.6435 29.5975 24.9311 28.3449 23.9837 27.2799C23.7637 27.0306 23.5437 26.7982 23.3127 26.5745L22.7334 20.4636C22.7036 20.151 22.478 19.8921 22.1724 19.8198L21.5226 19.6658L21.3686 18.3333H40.2292L38.3952 34.4667ZM40.3957 16.8667H21.2022L20.6214 11.7334H40.9787L40.3957 16.8667ZM42.5333 10.2667H19.0667V8.80001C19.0667 8.39499 19.395 8.06671 19.8 8.06671H41.8C42.205 8.06671 42.5333 8.39499 42.5333 8.80001V10.2667Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 13,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M31.0992 32.2664C31.141 32.2664 31.1821 32.2606 31.2231 32.2591C31.2341 32.2591 31.2451 32.2664 31.2561 32.2664C31.2929 32.2642 31.3294 32.259 31.3654 32.251C32.5133 32.1735 33.571 31.6014 34.2642 30.6832C35.1881 29.385 35.4523 27.7297 34.9784 26.2084C34.8765 25.8286 34.7833 25.456 34.6932 25.096C34.1212 22.8028 33.5749 20.6402 31.2583 20.5427C31.2348 20.5427 31.2128 20.5384 31.1894 20.5384C31.1659 20.5384 31.1314 20.5332 31.0991 20.5332C28.5075 20.5332 26.3984 23.1651 26.3984 26.3999C26.3984 29.6347 28.5076 32.2664 31.0992 32.2664ZM31.6668 22.1097C32.4251 22.4075 32.7587 23.4011 33.2706 25.4508C33.3623 25.8175 33.4576 26.2017 33.5639 26.5911C33.915 27.672 33.7434 28.8547 33.0997 29.7913C32.866 30.0979 32.5669 30.3484 32.224 30.5246C32.1993 29.264 31.951 28.0178 31.4907 26.844C31.4174 26.6153 31.344 26.3945 31.2795 26.184C30.8528 24.796 31.3529 22.997 31.6668 22.1097ZM30.0908 22.2197C29.6136 23.6361 29.5402 25.1574 29.8789 26.6131C29.9464 26.8331 30.0211 27.0612 30.0989 27.298C30.4656 28.4171 30.9056 29.7701 30.7259 30.766C29.1184 30.5152 27.8651 28.654 27.8651 26.3997C27.8652 24.4527 28.8002 22.7998 30.0908 22.2197Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 14,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M3.88298 38.5633L3.36452 39.0818C3.17391 39.2659 3.09743 39.5385 3.16454 39.7949C3.23166 40.0514 3.43189 40.2516 3.68825 40.3186C3.94468 40.3858 4.21728 40.3093 4.40144 40.1187L4.9199 39.6002C5.19782 39.3125 5.19387 38.855 4.91096 38.5722C4.62814 38.2893 4.1707 38.2854 3.88298 38.5633Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 15,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M10.8923 33.6256C11.1788 33.3391 11.1788 32.8745 10.8923 32.5879C10.6058 32.3014 10.1412 32.3014 9.85459 32.5879L9.33612 33.1064C9.15076 33.2916 9.07831 33.5617 9.14603 33.8148C9.21375 34.068 9.41141 34.2657 9.66449 34.3336C9.91758 34.4015 10.1877 34.3292 10.373 34.144L10.8923 33.6256Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 16,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M4.39861 31.7488L3.88014 32.2673C3.68953 32.4515 3.61305 32.7241 3.68017 32.9805C3.74728 33.2368 3.94752 33.4371 4.20387 33.5042C4.46031 33.5713 4.7329 33.4948 4.91707 33.3042L5.43553 32.7858C5.71345 32.498 5.7095 32.0406 5.42659 31.7578C5.14377 31.4749 4.68632 31.4709 4.39861 31.7488Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 17,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M4.39861 26.614L3.88014 27.1325C3.68953 27.3166 3.61305 27.5892 3.68017 27.8457C3.74728 28.102 3.94752 28.3022 4.20387 28.3694C4.46031 28.4365 4.7329 28.36 4.91707 28.1694L5.43553 27.6509C5.71345 27.3632 5.7095 26.9058 5.42659 26.6229C5.14377 26.3401 4.68632 26.3362 4.39861 26.614Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 18,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M11.0002 38.5633L10.4817 39.0818C10.2911 39.2659 10.2146 39.5385 10.2817 39.7949C10.3488 40.0514 10.5491 40.2516 10.8054 40.3186C11.0619 40.3858 11.3345 40.3093 11.5186 40.1187L12.0371 39.6002C12.315 39.3125 12.3111 38.855 12.0282 38.5722C11.7453 38.2893 11.2879 38.2854 11.0002 38.5633Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 19,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M16.3478 38.5633L15.8294 39.0817C15.6388 39.2659 15.5623 39.5385 15.6294 39.7949C15.6965 40.0513 15.8967 40.2516 16.1531 40.3186C16.4095 40.3857 16.6821 40.3092 16.8663 40.1186L17.3847 39.6002C17.6627 39.3125 17.6587 38.855 17.3758 38.5722C17.0929 38.2894 16.6355 38.2853 16.3478 38.5633Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 20,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("defs", {
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("clipPath", {
                    id: "clip0_1786_7223",
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("rect", {
                        width: "44",
                        height: "44",
                        fill: "white"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                        lineNumber: 24,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0))
                }, void 0, false, {
                    fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                    lineNumber: 23,
                    columnNumber: 5
                }, ("TURBOPACK compile-time value", void 0))
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
                lineNumber: 22,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx",
        lineNumber: 11,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = SandwichIcon;
var _c;
__turbopack_context__.k.register(_c, "SandwichIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AsianIcon",
    ()=>AsianIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
;
const AsianIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: className,
        xmlns: "http://www.w3.org/2000/svg",
        width: "44",
        height: "44",
        viewBox: "0 0 44 44",
        fill: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M15.1316 13.5671H17.2564C17.8077 13.5671 18.2563 14.0156 18.2563 14.567V16.0319C18.2563 16.3878 18.5448 16.6764 18.9008 16.6764C19.2567 16.6764 19.5453 16.3878 19.5453 16.0319V14.567C19.5453 13.3048 18.5184 12.278 17.2564 12.278H15.1316C14.5895 12.278 14.1484 11.837 14.1484 11.2949C14.1484 10.7528 14.5895 10.3119 15.1316 10.3119H19.8431C21.096 10.3119 22.1152 9.29256 22.1152 8.03968C22.1152 6.7868 21.0959 5.76758 19.8431 5.76758H16.0739C15.7179 5.76758 15.4293 6.05616 15.4293 6.41211C15.4293 6.76806 15.7179 7.05664 16.0739 7.05664H19.8431C20.3852 7.05664 20.8261 7.49767 20.8261 8.03968C20.8261 8.58177 20.3851 9.0228 19.8431 9.0228H15.1316C13.8787 9.0228 12.8594 10.0421 12.8594 11.2949C12.8594 12.5478 13.8787 13.5671 15.1316 13.5671V13.5671Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M7.38855 17.8923H9.49711C10.0414 17.8923 10.4844 18.3352 10.4844 18.8797V20.3334C10.4844 20.6893 10.7729 20.9779 11.1289 20.9779C11.4848 20.9779 11.7734 20.6893 11.7734 20.3334V18.8797C11.7734 17.6245 10.7522 16.6033 9.49711 16.6033H7.38855C6.85333 16.6033 6.41797 16.1678 6.41797 15.6327C6.41797 15.0976 6.85341 14.6621 7.38855 14.6621H9.85384C10.2098 14.6621 10.4984 14.3735 10.4984 14.0176C10.4984 13.6616 10.2098 13.373 9.85384 13.373H7.38855C6.14254 13.373 5.12891 14.3867 5.12891 15.6327C5.12891 16.8787 6.14254 17.8923 7.38855 17.8923Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 13,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M25.6523 26.8125C26.0083 26.8125 26.2969 26.5239 26.2969 26.168C26.2969 25.812 26.0083 25.5234 25.6523 25.5234C25.2964 25.5234 25.0078 25.812 25.0078 26.168C25.0078 26.5239 25.2964 26.8125 25.6523 26.8125Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 14,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M28.832 28.2734C29.188 28.2734 29.4766 27.9849 29.4766 27.6289C29.4766 27.2729 29.188 26.9844 28.832 26.9844C28.4761 26.9844 28.1875 27.2729 28.1875 27.6289C28.1875 27.9849 28.4761 28.2734 28.832 28.2734Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 15,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M30.7227 30.5078C31.0786 30.5078 31.3672 30.2192 31.3672 29.8633C31.3672 29.5073 31.0786 29.2188 30.7227 29.2188C30.3667 29.2188 30.0781 29.5073 30.0781 29.8633C30.0781 30.2192 30.3667 30.5078 30.7227 30.5078Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 16,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M28.0586 25.2656C28.4146 25.2656 28.7031 24.9771 28.7031 24.6211C28.7031 24.2651 28.4146 23.9766 28.0586 23.9766C27.7026 23.9766 27.4141 24.2651 27.4141 24.6211C27.4141 24.9771 27.7026 25.2656 28.0586 25.2656Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 17,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M25.9102 30.9375C26.2661 30.9375 26.5547 30.6489 26.5547 30.293C26.5547 29.937 26.2661 29.6484 25.9102 29.6484C25.5542 29.6484 25.2656 29.937 25.2656 30.293C25.2656 30.6489 25.5542 30.9375 25.9102 30.9375Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 18,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M42.9114 22.8115H41.083L41.9867 20.9439C43.1331 20.7156 44 19.702 44 18.4895C44 17.2459 43.0882 16.2117 41.8981 16.0192C40.5827 13.6501 38.0131 11.8708 34.8968 11.1605V11.1113C34.8968 10.7554 34.6083 10.4668 34.2523 10.4668C33.9573 10.4668 33.7091 10.6652 33.6326 10.9358C33.2401 10.8851 32.8407 10.8523 32.4363 10.8356C32.333 10.6178 32.1116 10.4668 31.8545 10.4668C31.5973 10.4668 31.376 10.6178 31.2726 10.8356C30.8681 10.8523 30.4687 10.8851 30.0762 10.9358C29.9997 10.6653 29.7516 10.4668 29.4565 10.4668C29.1005 10.4668 28.812 10.7554 28.812 11.1113V11.1605C25.6958 11.8708 23.1261 13.6502 21.8108 16.0192C20.6207 16.2117 19.709 17.2459 19.709 18.4895C19.709 18.5621 19.7123 18.634 19.7184 18.7049C16.7427 18.9817 14.0692 20.2248 12.0633 22.0902H8.01359C7.73755 22.0902 7.4904 22.214 7.32316 22.4086H5.43039C5.12033 21.6252 4.35067 21.0716 3.47342 21.0716C2.31344 21.0716 1.36976 22.0153 1.36976 23.1752C1.36976 23.2743 1.37758 23.3723 1.39124 23.4689C0.580851 23.7614 0 24.5381 0 25.448C0 25.852 0.114727 26.2404 0.325445 26.5728C0.114727 26.9053 0 27.2936 0 27.6976C0 28.8576 0.94368 29.8013 2.10366 29.8013C2.98091 29.8013 3.75057 29.2477 4.06063 28.4643H5.76537C5.84358 28.7515 6.0592 28.9886 6.35087 29.0876L8.37177 29.7739C8.35974 29.9821 8.35321 30.1917 8.35321 30.4028C8.35321 30.6015 8.35888 30.7994 8.36945 30.9967C8.05346 31.0729 7.75852 31.2037 7.49607 31.3798C7.06398 31.09 6.54491 30.9204 5.98666 30.9204C4.48791 30.9204 3.26863 32.1396 3.26863 33.6384C3.26863 33.6613 3.27035 33.6839 3.27095 33.7067H2.51685C2.09129 33.7067 1.71411 33.9458 1.53244 34.3305C1.35077 34.7154 1.40585 35.1584 1.6763 35.487L3.6098 37.8365C3.81743 38.0887 4.12371 38.2333 4.45036 38.2333H31.7103C32.0663 38.2333 32.3548 37.9447 32.3548 37.5888C32.3548 37.2328 32.0663 36.9442 31.7103 36.9442H4.54498L2.94147 34.9958H42.4853L40.8818 36.9442H34.7181C34.362 36.9442 34.0735 37.2328 34.0735 37.5888C34.0735 37.9447 34.362 38.2333 34.7181 38.2333H40.9764C41.3031 38.2333 41.6095 38.0886 41.8169 37.8364L43.7504 35.4871C44.0207 35.1584 44.0759 34.7154 43.8942 34.3305C43.7126 33.9457 43.3354 33.7067 42.9099 33.7067H42.2716C42.905 32.6107 43.143 31.3116 42.9119 30.0352C42.8639 29.7708 42.657 29.5637 42.3925 29.5159C40.6466 29.1998 38.857 29.7586 37.6048 31.0107C37.5283 31.0872 37.4554 31.1664 37.3842 31.2468C37.0148 31.0468 36.594 30.9308 36.1474 30.922V29.6956H36.835C37.925 29.6956 38.8117 28.8089 38.8117 27.7189V26.8537H42.9114C43.5116 26.8537 44 26.3653 44 25.7651V23.9001C44 23.2998 43.5116 22.8115 42.9114 22.8115V22.8115ZM6.29054 33.7068H4.56002C4.5589 33.6841 4.5577 33.6614 4.5577 33.6385C4.5577 32.8505 5.1987 32.2095 5.98666 32.2095C6.21079 32.2095 6.42254 32.262 6.61126 32.3546C6.40535 32.7372 6.28813 33.1743 6.28813 33.6385C6.28822 33.6614 6.28994 33.6839 6.29054 33.7068ZM38.5163 31.9222C39.3595 31.0792 40.5223 30.6489 41.7005 30.7273C41.7727 31.8126 41.412 32.8853 40.6953 33.7068H39.6325L40.5131 32.8262C40.7648 32.5745 40.7648 32.1664 40.5131 31.9147C40.2613 31.663 39.8533 31.663 39.6015 31.9147L38.6882 32.8281C38.6075 32.5704 38.4893 32.3292 38.3402 32.1107C38.3969 32.0462 38.4553 31.9832 38.5163 31.9222ZM25.5032 13.9428C26.4787 13.2892 27.6054 12.7991 28.812 12.4907V13.154C28.812 13.5099 29.1005 13.7985 29.4565 13.7985C29.8126 13.7985 30.1011 13.5099 30.1011 13.154V12.2351C30.4665 12.1831 30.8368 12.1488 31.2099 12.1296V13.154C31.2099 13.5099 31.4984 13.7985 31.8545 13.7985C32.2105 13.7985 32.499 13.5099 32.499 13.154V12.1296C32.8721 12.1489 33.2424 12.1832 33.6077 12.2351V13.154C33.6077 13.5099 33.8962 13.7985 34.2523 13.7985C34.6083 13.7985 34.8968 13.5099 34.8968 13.154V12.4907C36.1035 12.7991 37.2302 13.2892 38.2057 13.9429C39.1561 14.5796 39.9304 15.3485 40.4945 16.1988C40.2768 16.2946 40.0729 16.4206 39.89 16.5739C39.4452 16.2011 38.8773 15.9867 38.2829 15.9867C37.6885 15.9867 37.1205 16.2011 36.6758 16.5739C36.231 16.2011 35.663 15.9867 35.0687 15.9867C34.4743 15.9867 33.9063 16.2011 33.4616 16.5739C33.0168 16.2011 32.4488 15.9867 31.8545 15.9867C31.26 15.9867 30.6921 16.2011 30.2473 16.5739C29.8025 16.2011 29.2346 15.9867 28.6402 15.9867C28.0458 15.9867 27.4778 16.2011 27.0331 16.5739C26.5884 16.2011 26.0204 15.9867 25.426 15.9867C24.8316 15.9867 24.2637 16.2011 23.8189 16.5739C23.6361 16.4206 23.4321 16.2946 23.2144 16.1988C23.7785 15.3484 24.5528 14.5795 25.5032 13.9428V13.9428ZM22.2117 17.2757C22.642 17.2757 23.0441 17.5083 23.2612 17.8828C23.3765 18.0815 23.5889 18.204 23.8188 18.204C24.0486 18.204 24.261 18.0816 24.3763 17.8829C24.5935 17.5083 24.9957 17.2757 25.4259 17.2757C25.8562 17.2757 26.2584 17.5083 26.4755 17.8828C26.5908 18.0815 26.8031 18.204 27.033 18.204C27.2629 18.204 27.4752 18.0816 27.5906 17.8828C27.8077 17.5083 28.2098 17.2757 28.6401 17.2757C29.0703 17.2757 29.4725 17.5083 29.6898 17.8829C29.8051 18.0816 30.0175 18.204 30.2472 18.204C30.4771 18.204 30.6895 18.0816 30.8048 17.8828C31.0219 17.5083 31.4241 17.2757 31.8544 17.2757C32.2846 17.2757 32.6868 17.5083 32.904 17.8829C33.0192 18.0816 33.2317 18.204 33.4615 18.204C33.6914 18.204 33.9037 18.0816 34.019 17.8828C34.2361 17.5083 34.6383 17.2757 35.0686 17.2757C35.4988 17.2757 35.901 17.5083 36.1182 17.8829C36.2336 18.0816 36.4459 18.204 36.6757 18.204C36.9056 18.204 37.118 18.0816 37.2333 17.8828C37.4504 17.5083 37.8525 17.2757 38.2828 17.2757C38.713 17.2757 39.1152 17.5083 39.3325 17.8829C39.4477 18.0816 39.6602 18.204 39.89 18.204C40.1198 18.204 40.3322 18.0816 40.4475 17.8828C40.6646 17.5083 41.0668 17.2757 41.4971 17.2757C42.1663 17.2757 42.7108 17.8201 42.7108 18.4894C42.7108 19.1587 42.1663 19.7031 41.4971 19.7031C41.0668 19.7031 40.6646 19.4705 40.4475 19.096C40.3322 18.8973 40.1198 18.7748 39.89 18.7748C39.6602 18.7748 39.4477 18.8972 39.3325 19.096C39.1152 19.4705 38.713 19.7031 38.2828 19.7031C37.8525 19.7031 37.4504 19.4705 37.2333 19.096C37.118 18.8973 36.9056 18.7748 36.6757 18.7748C36.4459 18.7748 36.2335 18.8972 36.1182 19.096C35.901 19.4705 35.4988 19.7031 35.0686 19.7031C34.6383 19.7031 34.2361 19.4705 34.019 19.096C33.9037 18.8973 33.6914 18.7748 33.4615 18.7748C33.2317 18.7748 33.0192 18.8972 32.904 19.096C32.6868 19.4705 32.2846 19.7031 31.8544 19.7031C31.4241 19.7031 31.0219 19.4705 30.8048 19.096C30.6895 18.8973 30.4771 18.7748 30.2472 18.7748C30.0175 18.7748 29.805 18.8972 29.6898 19.096C29.4725 19.4705 29.0703 19.7031 28.6401 19.7031C28.2098 19.7031 27.8077 19.4705 27.5906 19.096C27.4752 18.8973 27.2629 18.7748 27.033 18.7748C26.8031 18.7748 26.5908 18.8972 26.4755 19.096C26.3486 19.3148 26.1583 19.4847 25.9363 19.5885C24.4222 18.9854 22.7569 18.6498 21.0094 18.6464C21.0026 18.5949 20.998 18.5428 20.998 18.4894C20.998 17.8201 21.5424 17.2757 22.2117 17.2757V17.2757ZM8.39163 23.3792H10.8635C10.6095 23.6955 10.3712 24.0233 10.1518 24.363H8.39163V23.3792ZM5.7328 27.1752H3.5567C3.22145 27.1752 2.94216 27.4322 2.9144 27.7664C2.87968 28.1846 2.52355 28.5122 2.10375 28.5122C1.65455 28.5122 1.28915 28.1468 1.28915 27.6976C1.28915 27.4541 1.397 27.225 1.58512 27.0694C1.7331 26.9469 1.81878 26.7649 1.81878 26.5728C1.81878 26.3806 1.7331 26.1986 1.58512 26.0761C1.397 25.9205 1.28915 25.6916 1.28915 25.4479C1.28915 24.9987 1.65455 24.6333 2.10375 24.6333C2.52355 24.6333 2.87968 24.9609 2.9144 25.3792C2.94216 25.7133 3.22145 25.9704 3.5567 25.9704H5.73289V27.1752H5.7328ZM5.95332 24.6814H4.06063C3.82362 24.0826 3.31779 23.619 2.70093 23.4333C2.67343 23.3511 2.65873 23.2641 2.65873 23.1751C2.65873 22.726 3.02414 22.3605 3.47334 22.3605C3.89314 22.3605 4.24927 22.6882 4.28407 23.1064C4.31183 23.4405 4.59113 23.6976 4.92637 23.6976H7.10256V24.363H6.64383C6.3678 24.363 6.12055 24.4869 5.95332 24.6814V24.6814ZM10.433 33.7068H7.5796C7.57848 33.6841 7.57728 33.6614 7.57728 33.6385C7.57728 32.8505 8.21829 32.2095 9.00625 32.2095C9.79421 32.2095 10.4352 32.8505 10.4352 33.6385C10.4353 33.6614 10.434 33.6841 10.433 33.7068ZM30.3116 33.7068H28.0679C28.0668 33.6841 28.0656 33.6614 28.0656 33.6385C28.0656 32.8505 28.7066 32.2095 29.4946 32.2095C29.8885 32.2095 30.2459 32.3698 30.5046 32.6285C30.3791 32.941 30.3093 33.2817 30.3093 33.6385C30.3092 33.6614 30.311 33.6839 30.3116 33.7068ZM29.4946 30.9204C27.9959 30.9204 26.7765 32.1396 26.7765 33.6384C26.7765 33.6613 26.7782 33.6839 26.7788 33.7067H11.722C11.7226 33.6838 11.7244 33.6613 11.7244 33.6384C11.7244 32.3655 10.8446 31.2946 9.66135 31.0006C9.64915 30.8023 9.64227 30.603 9.64227 30.4028C9.64227 30.337 9.64322 30.2715 9.64451 30.206L16.2366 32.4445C16.6807 32.5954 17.1349 32.6697 17.5847 32.6697C18.4345 32.6697 19.2687 32.4043 19.9891 31.8883C21.0906 31.0989 21.7223 29.8691 21.7223 28.5139C21.7223 28.0294 21.6392 27.5541 21.4753 27.1011C21.3541 26.7664 20.9846 26.5933 20.6498 26.7145C20.3151 26.8357 20.142 27.2052 20.2632 27.5399C20.3761 27.8518 20.4334 28.1795 20.4334 28.5138C20.4334 29.4482 19.9978 30.2961 19.2383 30.8403C18.479 31.3844 17.5359 31.5242 16.6512 31.2238L7.02195 27.954V25.652H17.5715C17.8948 25.652 18.2133 25.7062 18.5182 25.8131C18.8543 25.931 19.222 25.754 19.3397 25.4179C19.4575 25.0819 19.2805 24.7143 18.9446 24.5965C18.5023 24.4415 18.0403 24.3629 17.5715 24.3629H11.7273C13.7835 21.6861 17.1654 19.935 20.9831 19.935C27.2364 19.935 32.3238 24.6308 32.3238 30.4027C32.3238 30.6089 32.3166 30.8141 32.3036 31.0184C31.9142 31.1263 31.5596 31.3189 31.2609 31.5751C30.7855 31.1674 30.1685 30.9204 29.4946 30.9204V30.9204ZM34.454 33.7068H31.6006C31.5995 33.6841 31.5983 33.6614 31.5983 33.6385C31.5983 32.8505 32.2393 32.2095 33.0272 32.2095C33.8152 32.2095 34.4563 32.8505 34.4563 33.6385C34.4563 33.6614 34.4551 33.6841 34.454 33.7068ZM34.8583 31.2203C34.7555 31.2731 34.6558 31.331 34.5611 31.396C34.2745 31.1994 33.9482 31.0574 33.5974 30.9821C33.6073 30.7898 33.6128 30.5967 33.6128 30.4028C33.6128 30.1652 33.6029 29.9298 33.5878 29.6957H34.8583V31.2203ZM37.5226 33.6384C37.5226 33.6613 37.5214 33.684 37.5203 33.7067H35.743C35.7436 33.6838 35.7454 33.6613 35.7454 33.6384C35.7454 33.1816 35.6316 32.7511 35.4317 32.3729C35.6296 32.2685 35.8547 32.2094 36.0937 32.2094C36.8816 32.2094 37.5226 32.8504 37.5226 33.6384ZM37.5226 27.719C37.5226 28.0982 37.2142 28.4066 36.835 28.4066H33.4281C33.33 27.8764 33.1959 27.3574 33.0241 26.8537H37.5226V27.719ZM42.7109 25.5646H32.4932C32.2456 25.0563 31.9601 24.5674 31.6404 24.1005H34.375C34.731 24.1005 35.0195 23.8119 35.0195 23.456C35.0195 23.1 34.731 22.8115 34.375 22.8115H30.6187C30.0022 22.1345 29.3059 21.5227 28.5421 20.9899C28.5747 20.9912 28.6074 20.9922 28.6401 20.9922C29.2345 20.9922 29.8024 20.7778 30.2472 20.405C30.692 20.7778 31.26 20.9922 31.8544 20.9922C32.4487 20.9922 33.0167 20.7778 33.4615 20.405C33.9062 20.7778 34.4743 20.9922 35.0686 20.9922C35.6629 20.9922 36.2309 20.7778 36.6757 20.405C37.1204 20.7778 37.6885 20.9922 38.2828 20.9922C38.8772 20.9922 39.4451 20.7778 39.89 20.405C40.105 20.5853 40.3489 20.728 40.6106 20.8279L39.6508 22.8115H37.3828C37.0268 22.8115 36.7383 23.1 36.7383 23.456C36.7383 23.8119 37.0268 24.1005 37.3828 24.1005H42.7109V25.5646Z",
                fill: "#363853"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
                lineNumber: 19,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx",
        lineNumber: 11,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = AsianIcon;
var _c;
__turbopack_context__.k.register(_c, "AsianIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "SetIcon",
    ()=>SetIcon
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
;
const SetIcon = (param)=>{
    let { className } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: className,
        xmlns: "http://www.w3.org/2000/svg",
        width: "44",
        height: "45",
        viewBox: "0 0 44 45",
        fill: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                "clip-path": "url(#clip0_1786_7188)",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M31.1588 15.5313L30.688 13.9997C30.09 12.26 28.1783 11.3289 26.4181 11.9199C25.4279 12.2525 24.6503 13.021 24.3139 13.9997L23.8431 15.5313C23.4469 16.8229 23.3638 18.1886 23.6004 19.5178C23.8162 20.6369 24.535 21.5984 25.554 22.1308L25.0267 33.7809C24.9561 34.4311 25.1695 35.0803 25.6134 35.5654C26.5679 36.5974 28.1882 36.6691 29.2323 35.7257C29.2888 35.6747 29.3428 35.6212 29.3945 35.5654C29.8284 35.0941 30.0414 34.4639 29.9811 33.8294L29.4509 22.1294C30.4685 21.5967 31.1862 20.6359 31.4016 19.5178C31.6382 18.1886 31.555 16.8229 31.1588 15.5313ZM29.9569 19.2656C29.7981 20.0696 29.2184 20.7293 28.4353 20.9972C28.138 21.1076 27.9465 21.3947 27.9608 21.7082L28.5181 33.944C28.5438 34.184 28.4637 34.4233 28.2981 34.6007C27.8566 35.0327 27.1454 35.0327 26.7039 34.6007C26.5301 34.4089 26.4511 34.1509 26.4883 33.8961L27.0412 21.7082C27.0555 21.3947 26.864 21.1076 26.5667 20.9972C25.7835 20.7293 25.2038 20.0696 25.0451 19.2656C24.8489 18.162 24.918 17.0283 25.2467 15.956L25.7175 14.4238C26.0818 13.4502 27.1756 12.9529 28.1606 13.313C28.6814 13.5033 29.0919 13.9091 29.2844 14.4238L29.7553 15.956C30.0836 17.0284 30.1527 18.162 29.9569 19.2656Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 13,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M19.7982 11.7461C19.3932 11.7461 19.0648 12.0706 19.0648 12.4709V18.6942L17.0797 20.6563C16.9329 20.8009 16.8548 21.0004 16.8648 21.205L17.5065 33.8894C17.5218 34.163 17.4214 34.4305 17.2293 34.628C16.8279 35.0283 16.1741 35.0312 15.7691 34.6344C15.7669 34.6323 15.7648 34.6301 15.7626 34.628C15.5705 34.4305 15.4701 34.163 15.4854 33.8894L16.1315 21.205C16.1418 21.0005 16.064 20.8011 15.9174 20.6563L13.9315 18.6942V12.4709C13.9315 12.0706 13.6032 11.7461 13.1982 11.7461C12.7932 11.7461 12.4648 12.0706 12.4648 12.4709V18.9943C12.4648 19.1866 12.5422 19.3709 12.6797 19.5068L14.6494 21.4544L14.0239 33.8191C13.9574 35.1697 15.0112 36.318 16.3776 36.3838C17.7441 36.4496 18.9059 35.408 18.9724 34.0574C18.9764 33.978 18.9764 33.8986 18.9724 33.8192L18.3469 21.4545L20.3166 19.5069C20.4541 19.371 20.5315 19.1867 20.5315 18.9944V12.471C20.5315 12.0706 20.2032 11.7461 19.7982 11.7461Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 14,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M15.4013 11.7461C14.9963 11.7461 14.668 12.0706 14.668 12.4709V18.2695C14.668 18.6698 14.9963 18.9943 15.4013 18.9943C15.8063 18.9943 16.1346 18.6698 16.1346 18.2695V12.4709C16.1346 12.0706 15.8063 11.7461 15.4013 11.7461Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 15,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M17.6005 11.7461C17.1955 11.7461 16.8672 12.0706 16.8672 12.4709V18.2695C16.8672 18.6698 17.1955 18.9943 17.6005 18.9943C18.0055 18.9943 18.3339 18.6698 18.3339 18.2695V12.4709C18.3339 12.0706 18.0055 11.7461 17.6005 11.7461Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 16,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M22 0.873047C9.84977 0.873047 0 10.6085 0 22.6177C0 34.627 9.84977 44.3624 22 44.3624C34.1502 44.3624 44 34.627 44 22.6177C43.9863 10.6141 34.1446 0.886637 22 0.873047ZM22 42.9128C10.6597 42.9128 1.46667 33.8264 1.46667 22.6177C1.46667 11.4091 10.6597 2.32269 22 2.32269C33.3403 2.32269 42.5333 11.4091 42.5333 22.6177C42.5204 33.8211 33.3349 42.9 22 42.9128Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 17,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M24.3785 36.2232C24.3392 35.8246 23.9805 35.5329 23.5773 35.5718C23.5679 35.5727 23.5584 35.5738 23.549 35.5751L23.5519 35.5744C22.5195 35.6929 21.4765 35.6929 20.4441 35.5744C20.0417 35.5277 19.6773 35.8124 19.6301 36.2104C19.5829 36.6083 19.8708 36.9687 20.2732 37.0153C21.4182 37.1476 22.5749 37.1476 23.7199 37.0153C24.1229 36.9765 24.4178 36.6218 24.3785 36.2232Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 18,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M33.2196 13.2786C32.9593 12.9719 32.4968 12.9318 32.1865 13.1891C32.1855 13.1899 32.1845 13.1908 32.1834 13.1916C31.8738 13.4496 31.8344 13.9068 32.0954 14.2129C36.5169 19.4008 36.1787 27.0721 31.3173 31.8602C31.0304 32.1427 31.0295 32.6018 31.3155 32.8854C31.6014 33.169 32.0658 33.1698 32.3528 32.8872C37.7553 27.5677 38.1321 19.0436 33.2196 13.2786Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 19,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M17.0857 10.4541C17.0852 10.4541 17.0848 10.4531 17.0843 10.4531C17.0836 10.4531 17.0829 10.4541 17.082 10.4541H17.0857Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 20,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M25.459 8.52579C22.5931 7.8469 19.5873 8.02938 16.827 9.04984C16.4478 9.19073 16.2561 9.60877 16.3987 9.98341C16.5061 10.2658 16.7793 10.4527 17.0845 10.453C17.1722 10.4526 17.2591 10.4367 17.341 10.406C19.8268 9.48718 22.5336 9.3231 25.1144 9.93485C25.5081 10.0289 25.9043 9.78979 25.9995 9.40065C26.0946 9.01151 25.8527 8.61984 25.459 8.52579Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 21,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                        d: "M12.649 31.8233C10.1768 29.384 8.7913 26.0707 8.79973 22.618C8.79249 19.8596 9.67652 17.1708 11.3231 14.9436C11.5665 14.6236 11.5013 14.1692 11.1776 13.9287C10.8538 13.6881 10.3941 13.7526 10.1507 14.0726C10.1464 14.0783 10.1422 14.084 10.1381 14.0898C5.89821 19.851 6.52209 27.8033 11.6099 32.8496C11.8966 33.1332 12.3617 33.1334 12.6486 32.85C12.9355 32.5666 12.9357 32.1069 12.649 31.8233Z",
                        fill: "#363853"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 22,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("defs", {
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("clipPath", {
                    id: "clip0_1786_7188",
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("rect", {
                        width: "44",
                        height: "43.4894",
                        fill: "white",
                        transform: "translate(0 0.873047)"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                        lineNumber: 26,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0))
                }, void 0, false, {
                    fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                    lineNumber: 25,
                    columnNumber: 5
                }, ("TURBOPACK compile-time value", void 0))
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
                lineNumber: 24,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx",
        lineNumber: 11,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = SetIcon;
var _c;
__turbopack_context__.k.register(_c, "SetIcon");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/dishes/burger_1.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/burger_1.5204ea98.png");}),
"[project]/src/assets/dishes/burger_1.png.mjs { IMAGE => \"[project]/src/assets/dishes/burger_1.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/dishes/burger_1.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 144,
    height: 144,
    blurWidth: 8,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAA7UlEQVR42j2OO0vDUACF74/yH7j4B3QtLiqok+Kjo4uTL3BRiC5ObibQxyBNixpQqSioiDqIYiHWNonNFZN783mjtAfOYzhwjmCAjEyrP+a5D5FLErT4uq0QnllEnoV8qqFk97+gE0mnsUVYnaVXmyF2jdfniZq76FQiYvnGVXWZO2eBi+MJzhuTnB4VuLHHkb13ROC/4G6OUZ8bZr9ouDRCpTiEt14g8FsIlXzzXF7DWRzFXp3iurzNyd40r94O6Y+ZMLdJu/eETYu2u2K2N4gfDlDRI+i8oGK0f4hul9AdF+U76A8b/Vkiiy75BcVU2wCsGAEtAAAAAElFTkSuQmCC"
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/dishes/burger_2.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/burger_2.3088aec9.png");}),
"[project]/src/assets/dishes/burger_2.png.mjs { IMAGE => \"[project]/src/assets/dishes/burger_2.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/dishes/burger_2.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 130,
    height: 130,
    blurWidth: 8,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAABE0lEQVR42gEIAff+AAEBAQAVEg8TPDElOT8xITwlHxIjCQkDCQAAAAAAAAAAABwXEhuZeFGwuY5W7LmHS+6xhUjab2ArhhwXDh0HAwMGAEM9GkuWoTbpdYsl/36UJ/+Lni7/qqRP5FxHQFgKBgQIAD8oGD6chTjAqLI26rezQP2/o0P/vYNP83xWOZ0mHQwgADQkFS27hk22nnZJ35phQf+WVjf/l1Q5/qpxPcEmHQ0eACIcDRmAZUJxroFe55NhPv6nbj3zq2w+wHpILXcLBwQJAAsIAwhxWlZmu5WEt5NtU5ZTPRxRIRkIHhIOAw4TDwEKADInBCt9YRNvi2okfVA8DUVlTwdZY04HV1VDBkZ9YglGrgxWNk0CZfwAAAAASUVORK5CYII="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/dishes/burger_3.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/burger_3.b4ed2b17.png");}),
"[project]/src/assets/dishes/burger_3.png.mjs { IMAGE => \"[project]/src/assets/dishes/burger_3.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/dishes/burger_3.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 144,
    height: 144,
    blurWidth: 8,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAA9UlEQVR42j2OvUoDQRSF5xGs7LW0E6x8CF9BECRYCBY2KUTRVhGxiwgWgvgDwcUYEpuooAFXUNJoIayVZJOwcTfruLsz8zlqkgsXDvd+53AEgzEKk8aYTFqth2fx90s+UW9VUrdgd4/ktYyRQR+wtGo+kD4XSK5X+K4sIWtrZNbwmyqMzoi9KvJpmeguj+/M41/k6NZX0TZZhEGLxtksXnGcoDLKR3GEq8UxahszyKiJ6EVd6qeb7C5Mc5if5Gh9gp25Kcr7Ob7i9n+HJPR4d495dLa5P9+icXtA0H6xFXoWUDHaP0G1SmSdG1K/ZLWD7lxiQpcfSyvbk9fB6yEAAAAASUVORK5CYII="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/dishes/burger_4.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/burger_4.3bc8a57c.png");}),
"[project]/src/assets/dishes/burger_4.png.mjs { IMAGE => \"[project]/src/assets/dishes/burger_4.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/dishes/burger_4.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 144,
    height: 144,
    blurWidth: 8,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAA8klEQVR42k2NPUtCUQCGz18JXBpag/5ANAUNDnaHEFJqKGgoRDQkAqm17wsmYiRKUERiWzXavbrUP6glaenKvea55/h41MUX3nd6eF7BVJRS405HjMbrejiOS+PpmWqlRrPpEAS9CaCU5Lp8Rjy+yuaGxX42RiKxQql8i9YaIcMupUeL5N4M6XwEuxrhwl4wQJa+9I0h/Oft9YDczhyFzCz3xXkaxWXclm0MEtELAio3BVLba2zFlkhGF1m3opycXiLDEKG14uOzxfmVTSZ3yG4qTf7omHb7nYEyF5jRnRqyU8f/eeHv6wH/+w71W2fguQwBsPbMXuDgqggAAAAASUVORK5CYII="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/dishes/burger_5.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/burger_5.7ed712c5.png");}),
"[project]/src/assets/dishes/burger_5.png.mjs { IMAGE => \"[project]/src/assets/dishes/burger_5.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/dishes/burger_5.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 144,
    height: 144,
    blurWidth: 8,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAA40lEQVR42oWOy0sCURTG79/WMoKoRdC2RZuoaFu0lahdj3UIEmVQ0UuQFgqhke5EUFFHxIWPGXFGR2bmzp2fd8C9B86B8z34PsGKEfGJQh85quMZefzOL9JqasxbCpTEq75gvx0yed7Dft1n+nlEUHvXToWQvsWgcI6ZO2H2f4pbOsPMH9MvXSCljQgDh0zqgLvLTZK36+RSG9xfrVH8SiADFxHn9/+uaSR3KCa2aT3uYjxsYZZvdA8Zl1SEbhfHyDKupPU+4bR/NNbT1FwLQhc1TKOsDJFdIBpnUeaH/r+JnDILqcLgYwwXSOUAAAAASUVORK5CYII="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Second/Second.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$index$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/index.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Second/Second.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/DishTab/DishTab.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/DishItem/DishItem.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$BurgerIcon$2f$BurgerIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/BurgerIcon/BurgerIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$PizzaIcon$2f$PizzaIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/PizzaIcon/PizzaIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SandwichIcon$2f$SandwichIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/SandwichIcon/SandwichIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$AsianIcon$2f$AsianIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/AsianIcon/AsianIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SetIcon$2f$SetIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Icons/SetIcon/SetIcon.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/dishes/burger_1.png.mjs { IMAGE => "[project]/src/assets/dishes/burger_1.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/dishes/burger_2.png.mjs { IMAGE => "[project]/src/assets/dishes/burger_2.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/dishes/burger_3.png.mjs { IMAGE => "[project]/src/assets/dishes/burger_3.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/dishes/burger_4.png.mjs { IMAGE => "[project]/src/assets/dishes/burger_4.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/dishes/burger_5.png.mjs { IMAGE => "[project]/src/assets/dishes/burger_5.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/framer-motion/dist/es/render/components/motion/proxy.mjs [client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature();
"use client";
;
;
;
;
;
;
;
;
;
;
;
;
;
;
;
const tabs = [
    {
        id: 'burger',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$BurgerIcon$2f$BurgerIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["BurgerIcon"],
        title: 'Burger'
    },
    {
        id: 'pizza',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$PizzaIcon$2f$PizzaIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["PizzaIcon"],
        title: 'Pizza'
    },
    {
        id: 'sandwich',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SandwichIcon$2f$SandwichIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["SandwichIcon"],
        title: 'Sandwich'
    },
    {
        id: 'asian',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$AsianIcon$2f$AsianIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["AsianIcon"],
        title: 'Asian Food'
    },
    {
        id: 'set',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Icons$2f$SetIcon$2f$SetIcon$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["SetIcon"],
        title: 'Set Menu'
    }
];
const dishes = [
    {
        id: 'burger_01',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_1$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        title: 'Cheeseburger With Salad',
        price: '$18.00'
    },
    {
        id: 'burger_02',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_2$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        title: 'Beef Burger',
        price: '$15.00'
    },
    {
        id: 'burger_03',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_3$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        title: 'Royel Cheeseburger',
        price: '$16.00'
    },
    {
        id: 'burger_04',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_4$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        title: 'Black Gambugrer',
        price: '$14.00'
    },
    {
        id: 'burger_05',
        Icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$dishes$2f$burger_5$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        title: 'Chicken Burger',
        price: '$15.00'
    }
];
const Second = ()=>{
    _s();
    const [activeTab, setActiveTab] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$index$2e$js__$5b$client$5d$__$28$ecmascript$29$__["useState"])(tabs[0].id);
    const [activeDish, setActiveDish] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$index$2e$js__$5b$client$5d$__$28$ecmascript$29$__["useState"])(dishes[0].id);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['section'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$client$5d$__$28$ecmascript$29$__["motion"].h1, {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['headerText'],
                initial: {
                    opacity: 0,
                    y: -150
                },
                whileInView: {
                    opacity: 1,
                    y: 0
                },
                transition: {
                    duration: 2
                },
                viewport: {
                    once: true
                },
                children: [
                    "Our popular ",
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        children: "Category"
                    }, void 0, false, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 51,
                        columnNumber: 17
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                lineNumber: 44,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['tabs'],
                children: tabs.map((tab)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishTab$2f$DishTab$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["DishTab"], {
                        isActive: activeTab === tab.id,
                        onClick: ()=>setActiveTab(tab.id),
                        ...tab
                    }, tab.id, false, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 56,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0)))
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                lineNumber: 54,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['dishes'],
                children: dishes.map((dish)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$DishItem$2f$DishItem$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["DishItem"], {
                        isActive: activeDish === dish.id,
                        onClick: ()=>setActiveDish(dish.id),
                        ...dish
                    }, dish.id, false, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 67,
                        columnNumber: 6
                    }, ("TURBOPACK compile-time value", void 0)))
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                lineNumber: 65,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['swipes'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                        style: {
                            cursor: 'pointer'
                        },
                        xmlns: "http://www.w3.org/2000/svg",
                        width: "34",
                        height: "34",
                        viewBox: "0 0 34 34",
                        fill: "none",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                                "clip-path": "url(#clip0_1786_7401)",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                        d: "M7.43094e-07 17C3.33327e-07 7.62563 7.62563 -3.33327e-07 17 -7.43094e-07C26.3744 -1.15286e-06 34 7.62563 34 17C34 26.3744 26.373 34 17 34C7.62696 34 1.15286e-06 26.3744 7.43094e-07 17ZM31.3664 17C31.3664 9.07939 24.9219 2.6336 17 2.6336C9.07807 2.63361 2.63361 9.07939 2.63361 17C2.63361 24.9219 9.07807 31.3664 17 31.3664C24.9219 31.3664 31.3664 24.9206 31.3664 17Z",
                                        fill: "#D1D2DC"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 79,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                        d: "M18.8188 24.5196L12.2348 17.9355C11.7238 17.4219 11.7238 16.5924 12.2348 16.0788L18.8188 9.49474C19.3113 9.07207 20.0395 9.07207 20.532 9.49474C21.0837 9.96749 21.1482 10.7997 20.6755 11.3515L15.0264 17.0006L20.6755 22.6628C21.1865 23.1764 21.1865 24.006 20.6755 24.5196C20.1619 25.0305 19.3323 25.0305 18.8188 24.5196Z",
                                        fill: "#D1D2DC"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 80,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0))
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 78,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("defs", {
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("clipPath", {
                                    id: "clip0_1786_7401",
                                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("rect", {
                                        width: "34",
                                        height: "34",
                                        fill: "white",
                                        transform: "matrix(4.37114e-08 1 1 -4.37114e-08 0 0)"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 84,
                                        columnNumber: 8
                                    }, ("TURBOPACK compile-time value", void 0))
                                }, void 0, false, {
                                    fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                    lineNumber: 83,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 82,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 77,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                        xmlns: "http://www.w3.org/2000/svg",
                        width: "90",
                        height: "14",
                        viewBox: "0 0 90 14",
                        fill: "none",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                cx: "32.0186",
                                cy: "6.9991",
                                r: "6.05769",
                                fill: "#FF7A50"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 90,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                opacity: "0.2",
                                cx: "6.05769",
                                cy: "6.9991",
                                r: "6.05769",
                                fill: "#363853"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 91,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                opacity: "0.2",
                                cx: "57.9796",
                                cy: "6.9991",
                                r: "6.05769",
                                fill: "#363853"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 92,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                opacity: "0.2",
                                cx: "83.9405",
                                cy: "6.9991",
                                r: "6.05769",
                                fill: "#363853"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 93,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 89,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                        style: {
                            cursor: 'pointer'
                        },
                        xmlns: "http://www.w3.org/2000/svg",
                        width: "34",
                        height: "34",
                        viewBox: "0 0 34 34",
                        fill: "none",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                                "clip-path": "url(#clip0_1786_7397)",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                        d: "M34 17C34 7.62563 26.3744 -3.33327e-07 17 -7.43094e-07C7.62563 -1.15286e-06 -3.33327e-07 7.62563 -7.43094e-07 17C-1.15286e-06 26.3744 7.62696 34 17 34C26.373 34 34 26.3744 34 17ZM2.6336 17C2.6336 9.07939 9.07807 2.6336 17 2.6336C24.9219 2.63361 31.3664 9.07939 31.3664 17C31.3664 24.9219 24.9219 31.3664 17 31.3664C9.07807 31.3664 2.6336 24.9206 2.6336 17Z",
                                        fill: "#FF7A50"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 98,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                        d: "M15.1812 24.5196L21.7652 17.9355C22.2762 17.4219 22.2762 16.5924 21.7652 16.0788L15.1812 9.49474C14.6887 9.07207 13.9605 9.07207 13.468 9.49474C12.9163 9.96749 12.8518 10.7997 13.3245 11.3515L18.9736 17.0006L13.3245 22.6628C12.8135 23.1764 12.8135 24.006 13.3245 24.5196C13.8381 25.0305 14.6677 25.0305 15.1812 24.5196Z",
                                        fill: "#FF7A50"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 99,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0))
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 97,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("defs", {
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("clipPath", {
                                    id: "clip0_1786_7397",
                                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("rect", {
                                        width: "34",
                                        height: "34",
                                        fill: "white",
                                        transform: "translate(34) rotate(90)"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                        lineNumber: 103,
                                        columnNumber: 8
                                    }, ("TURBOPACK compile-time value", void 0))
                                }, void 0, false, {
                                    fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                    lineNumber: 102,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            }, void 0, false, {
                                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                                lineNumber: 101,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Sections/Second/Second.tsx",
                        lineNumber: 96,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Sections/Second/Second.tsx",
                lineNumber: 76,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/Sections/Second/Second.tsx",
        lineNumber: 43,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_s(Second, "ZxpClhYVHWtmuaPWxDWKmuLpSiU=");
_c = Second;
const __TURBOPACK__default__export__ = Second;
var _c;
__turbopack_context__.k.register(_c, "Second");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Third/Third.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "button": "Third-module-scss-module__0fqrLa__button",
  "buttonExplore": "Third-module-scss-module__0fqrLa__buttonExplore",
  "buttonsContainer": "Third-module-scss-module__0fqrLa__buttonsContainer",
  "dishes": "Third-module-scss-module__0fqrLa__dishes",
  "headerText": "Third-module-scss-module__0fqrLa__headerText",
  "img": "Third-module-scss-module__0fqrLa__img",
  "link": "Third-module-scss-module__0fqrLa__link",
  "resturent": "Third-module-scss-module__0fqrLa__resturent",
  "section": "Third-module-scss-module__0fqrLa__section",
  "swipes": "Third-module-scss-module__0fqrLa__swipes",
  "tabs": "Third-module-scss-module__0fqrLa__tabs",
  "text": "Third-module-scss-module__0fqrLa__text",
  "textContainer": "Third-module-scss-module__0fqrLa__textContainer",
});
}),
"[project]/src/assets/deliveryman.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/deliveryman.2de03f4c.png");}),
"[project]/src/assets/deliveryman.png.mjs { IMAGE => \"[project]/src/assets/deliveryman.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/deliveryman.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 2175,
    height: 2634,
    blurWidth: 7,
    blurHeight: 8,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAcAAAAICAYAAAA1BOUGAAAA6klEQVR42jXPPWvCQADGcVso1A6FUrqXLv0GBacO3Zz6Cdq53dvP0KWjk4vOopM4CdHgYISgKB4SfI1Rz/MlciY5L3e5E04cnuX5Tf+YlDJ2npDykkXyhnJ5y4W8Op0Ri0dh8OBR/uJMR8UZZhpY0U+FkYcSm17lf7m0f8dGNkTrKTMc70ch2cFXs5S2h9XUpJn74n0zS1oL/0Mh3HhPf5lyodNt69WaxoHtYIBIUiH26V1et77BfK9VLMQ70EeD7SGhkIb82gTOex+6Ob1uuI2Ja81w+HzKEOKCEXKPA/poQ/Q2XAfJAxfxI6C8rTCDf8BBAAAAAElFTkSuQmCC"
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/resturent.png (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/resturent.e9fb4dd4.png");}),
"[project]/src/assets/resturent.png.mjs { IMAGE => \"[project]/src/assets/resturent.png (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$resturent$2e$png__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/resturent.png (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$resturent$2e$png__$28$static__in__ecmascript$29$__["default"],
    width: 394,
    height: 144,
    blurWidth: 8,
    blurHeight: 3,
    blurDataURL: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAADCAYAAACuyE5IAAAAVUlEQVR42jWMSwrAIBBDXUg1/nZS6zjgqpT2It31/rfpKBgIgbwQ9d6te/gMlxhIbG04jPW7JAGRVOxPNsaJZzlg0XoLauk7L3YIRWCdD4h1DCVJ3H4v6AXExNblegAAAABJRU5ErkJggg=="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Third/Third.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Third",
    ()=>Third
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Third/Third.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/deliveryman.png.mjs { IMAGE => "[project]/src/assets/deliveryman.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/image.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$resturent$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$resturent$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/resturent.png.mjs { IMAGE => "[project]/src/assets/resturent.png (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
;
;
;
;
;
;
const Third = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['section'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['img'],
                src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$deliveryman$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
                alt: ""
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/Third/Third.tsx",
                lineNumber: 11,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['textContainer'],
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['text'],
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                    children: "Stay"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/Sections/Third/Third.tsx",
                                    lineNumber: 14,
                                    columnNumber: 10
                                }, ("TURBOPACK compile-time value", void 0)),
                                " At Home, We Will ",
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("br", {}, void 0, false, {
                                    fileName: "[project]/src/components/Sections/Third/Third.tsx",
                                    lineNumber: 14,
                                    columnNumber: 45
                                }, ("TURBOPACK compile-time value", void 0)),
                                " Provide ",
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                    children: "Good Food"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/Sections/Third/Third.tsx",
                                    lineNumber: 14,
                                    columnNumber: 60
                                }, ("TURBOPACK compile-time value", void 0))
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/Sections/Third/Third.tsx",
                            lineNumber: 14,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0)),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                            children: "We provide tasty food and superfast delivery at your home.  Let’s use our services right now and get discounts of up to 50%."
                        }, void 0, false, {
                            fileName: "[project]/src/components/Sections/Third/Third.tsx",
                            lineNumber: 16,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0)),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                            className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['resturent'],
                            src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$resturent$2e$png$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$resturent$2e$png__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
                            alt: "test"
                        }, void 0, false, {
                            fileName: "[project]/src/components/Sections/Third/Third.tsx",
                            lineNumber: 18,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0)),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                            className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['button'],
                            children: "See more"
                        }, void 0, false, {
                            fileName: "[project]/src/components/Sections/Third/Third.tsx",
                            lineNumber: 20,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0))
                    ]
                }, void 0, true, {
                    fileName: "[project]/src/components/Sections/Third/Third.tsx",
                    lineNumber: 13,
                    columnNumber: 5
                }, ("TURBOPACK compile-time value", void 0))
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/Third/Third.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/Sections/Third/Third.tsx",
        lineNumber: 10,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Third;
var _c;
__turbopack_context__.k.register(_c, "Third");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Fourth/Fourth.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "restaurants": "Fourth-module-scss-module__D8WAHa__restaurants",
  "section": "Fourth-module-scss-module__D8WAHa__section",
});
}),
"[project]/src/components/UI/Restaurant/Restaurant.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "buttonNext": "Restaurant-module-scss-module__I-Z5Yq__buttonNext",
  "img": "Restaurant-module-scss-module__I-Z5Yq__img",
  "item": "Restaurant-module-scss-module__I-Z5Yq__item",
  "time": "Restaurant-module-scss-module__I-Z5Yq__time",
});
}),
"[project]/src/components/UI/Restaurant/Restaurant.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Restaurant",
    ()=>Restaurant
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Restaurant/Restaurant.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/image.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
;
;
;
;
const Restaurant = (param)=>{
    let { icon, name, time } = param;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['item'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$image$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['img'],
                src: icon,
                alt: "restaurant"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                lineNumber: 16,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                children: name
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                lineNumber: 17,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['time'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                        xmlns: "http://www.w3.org/2000/svg",
                        width: "22",
                        height: "22",
                        viewBox: "0 0 22 22",
                        fill: "none",
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("g", {
                            opacity: "0.9",
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M11.5764 2.54065V1.58181C11.5764 1.41974 11.512 1.2643 11.3974 1.14969C11.2828 1.03509 11.1274 0.970703 10.9653 0.970703C10.8032 0.970703 10.6478 1.03509 10.5332 1.14969C10.4186 1.2643 10.3542 1.41974 10.3542 1.58181V2.54615C5.55209 2.87981 1.74609 6.89023 1.74609 11.7758C1.74609 16.8782 5.89829 21.0304 11.0017 21.0304C16.1051 21.0304 20.2573 16.8782 20.2573 11.7758C20.2573 6.86579 16.4131 2.83856 11.5764 2.54065V2.54065ZM11.0017 19.8082C6.57204 19.8082 2.96832 16.2045 2.96832 11.7758C2.96832 7.34643 6.57204 3.74301 11.0017 3.74301C15.4313 3.74301 19.035 7.34643 19.035 11.7758C19.035 16.2045 15.4313 19.8082 11.0017 19.8082Z",
                                    fill: "#363853"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                    lineNumber: 21,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0)),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M7.86495 17.323C5.86998 16.1915 4.63064 14.0658 4.63064 11.7763C4.63064 11.607 4.49406 11.4707 4.32509 11.4707C4.15611 11.4707 4.01953 11.607 4.01953 11.7763C4.01953 14.2855 5.37773 16.6147 7.56367 17.855C7.63421 17.8949 7.71774 17.9052 7.79587 17.8836C7.874 17.862 7.94034 17.8102 7.98029 17.7396C8.02025 17.6691 8.03054 17.5856 8.00891 17.5074C7.98727 17.4293 7.93549 17.363 7.86495 17.323Z",
                                    fill: "#363853"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                    lineNumber: 22,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0)),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M9.53064 18.1598C9.41231 18.1289 9.29484 18.0949 9.17833 18.0578C9.10161 18.0348 9.01895 18.0429 8.94812 18.0802C8.8773 18.1176 8.82397 18.1813 8.79962 18.2576C8.77527 18.3339 8.78185 18.4167 8.81793 18.4882C8.85401 18.5596 8.91672 18.6141 8.99255 18.6398C9.11967 18.6808 9.24739 18.7175 9.37786 18.7508C9.4563 18.771 9.53958 18.7593 9.60937 18.7181C9.67916 18.677 9.72975 18.6098 9.75003 18.5314C9.76008 18.4926 9.76238 18.4522 9.75679 18.4125C9.7512 18.3728 9.73783 18.3346 9.71745 18.3001C9.69707 18.2655 9.67008 18.2354 9.63802 18.2113C9.60596 18.1872 9.56947 18.1697 9.53064 18.1598Z",
                                    fill: "#363853"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                    lineNumber: 23,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0)),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M18.8873 5.72824C19.002 5.84267 19.1575 5.90682 19.3196 5.90659C19.4816 5.90636 19.6369 5.84177 19.7514 5.72702C19.8658 5.61227 19.93 5.45676 19.9297 5.29471C19.9295 5.13266 19.8649 4.97733 19.7501 4.86291L18.1634 3.28013C18.1066 3.22341 18.0392 3.17844 17.965 3.1478C17.8908 3.11716 17.8113 3.10145 17.7311 3.10156C17.6508 3.10168 17.5714 3.11761 17.4973 3.14846C17.4232 3.17932 17.3559 3.22447 17.2993 3.28135C17.185 3.39615 17.1209 3.55164 17.1211 3.71366C17.1213 3.87568 17.1859 4.03099 17.3005 4.14546L18.8873 5.72824V5.72824Z",
                                    fill: "#363853"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                    lineNumber: 24,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0)),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M11.5777 11.6627V6.77713C11.5777 6.61505 11.5133 6.45961 11.3987 6.34501C11.2841 6.2304 11.1287 6.16602 10.9666 6.16602C10.8045 6.16602 10.6491 6.2304 10.5345 6.34501C10.4199 6.45961 10.3555 6.61505 10.3555 6.77713V11.9267C10.3555 12.095 10.4432 12.2554 10.5654 12.3706L12.3538 14.042C12.4721 14.1532 12.6227 14.2089 12.7733 14.2089C12.8552 14.209 12.9361 14.192 13.011 14.1589C13.0859 14.1259 13.1531 14.0775 13.2081 14.017C13.4407 13.7713 13.4199 13.3848 13.1745 13.1532L11.5777 11.6627V11.6627Z",
                                    fill: "#363853"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                    lineNumber: 25,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                            lineNumber: 20,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0))
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                        lineNumber: 19,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        children: time
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                        lineNumber: 28,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['buttonNext'],
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                            xmlns: "http://www.w3.org/2000/svg",
                            width: "24",
                            height: "24",
                            viewBox: "0 0 24 24",
                            fill: "none",
                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                d: "M13.121 6.29279C12.9335 6.48031 12.8282 6.73462 12.8282 6.99979C12.8282 7.26495 12.9335 7.51926 13.121 7.70679L16.413 10.9998L6 11.0068C5.73478 11.0068 5.48043 11.1121 5.29289 11.2997C5.10536 11.4872 5 11.7416 5 12.0068C5 12.272 5.10536 12.5264 5.29289 12.7139C5.48043 12.9014 5.73478 13.0068 6 13.0068L16.414 12.9998L13.121 16.2928C13.0255 16.385 12.9493 16.4954 12.8969 16.6174C12.8445 16.7394 12.8169 16.8706 12.8157 17.0034C12.8146 17.1362 12.8399 17.2678 12.8902 17.3907C12.9405 17.5136 13.0147 17.6253 13.1086 17.7192C13.2025 17.8131 13.3141 17.8873 13.437 17.9376C13.5599 17.9879 13.6916 18.0132 13.8244 18.012C13.9572 18.0109 14.0884 17.9833 14.2104 17.9309C14.3324 17.8785 14.4428 17.8023 14.535 17.7068L18.121 14.1218C18.3996 13.8432 18.6207 13.5125 18.7715 13.1485C18.9222 12.7844 18.9999 12.3943 18.9999 12.0003C18.9999 11.6063 18.9222 11.2161 18.7715 10.8521C18.6207 10.4881 18.3996 10.1574 18.121 9.87879L14.535 6.29279C14.3475 6.10532 14.0932 6 13.828 6C13.5628 6 13.3085 6.10532 13.121 6.29279V6.29279Z",
                                fill: "white"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                                lineNumber: 31,
                                columnNumber: 7
                            }, ("TURBOPACK compile-time value", void 0))
                        }, void 0, false, {
                            fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                            lineNumber: 30,
                            columnNumber: 6
                        }, ("TURBOPACK compile-time value", void 0))
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                        lineNumber: 29,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
                lineNumber: 18,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Restaurant/Restaurant.tsx",
        lineNumber: 15,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Restaurant;
var _c;
__turbopack_context__.k.register(_c, "Restaurant");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/1.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/1.272694b5.jpg");}),
"[project]/src/assets/restaurants/1.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/1.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/1.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 722,
    height: 542,
    blurWidth: 8,
    blurHeight: 6,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAGAAgDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDkNAv1ktALdAL5wY43MSqq/Uj734iuJwmqmj0OtSg4ao//2Q=="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/2.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/2.a652b4be.jpg");}),
"[project]/src/assets/restaurants/2.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/2.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/2.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 722,
    height: 481,
    blurWidth: 8,
    blurHeight: 5,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAFAAgDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDN0qTdaOgBXYnJB+9zXi4uNpJ9z1sL7112P//Z"
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/3.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/3.9059741b.jpg");}),
"[project]/src/assets/restaurants/3.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/3.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/3.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 541,
    height: 721,
    blurWidth: 6,
    blurHeight: 8,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAIAAYDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDjrOPTp49lxcLH5GUXOPm/2uemeK82cqid4x3PSp06Lumz/9k="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/4.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/4.36cf9e22.jpg");}),
"[project]/src/assets/restaurants/4.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/4.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/4.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 722,
    height: 481,
    blurWidth: 8,
    blurHeight: 5,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAFAAgDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgZfsttoxtRZxtuO7zGxuB+uM1w+86l7nS7RjypH//2Q=="
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/5.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/5.3b75b1d9.jpg");}),
"[project]/src/assets/restaurants/5.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/5.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/5.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 480,
    height: 721,
    blurWidth: 5,
    blurHeight: 8,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAIAAUDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCCa6s22yJqbIrDhDGCFHt6V58ac/5DudT++f/Z"
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/assets/restaurants/6.jpg (static in ecmascript)", ((__turbopack_context__) => {

__turbopack_context__.v("/_next/static/media/6.75d6dfa8.jpg");}),
"[project]/src/assets/restaurants/6.jpg.mjs { IMAGE => \"[project]/src/assets/restaurants/6.jpg (static in ecmascript)\" } [client] (structured image object with data url, ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg__$28$static__in__ecmascript$29$__ = __turbopack_context__.i("[project]/src/assets/restaurants/6.jpg (static in ecmascript)");
;
const __TURBOPACK__default__export__ = {
    src: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg__$28$static__in__ecmascript$29$__["default"],
    width: 722,
    height: 481,
    blurWidth: 8,
    blurHeight: 5,
    blurDataURL: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD/wAARCAAFAAgDAREAAhEBAxEB/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCzp1g19CuoCbykuSS0QBPb1z/IUqlOoo3UyqVWKlZxTP/Z"
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Sections/Fourth/Fourth.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Fourth",
    ()=>Fourth
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Fourth$2f$Fourth$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Fourth/Fourth.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Restaurant/Restaurant.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/1.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/1.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/2.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/2.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/3.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/3.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/4.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/4.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/5.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/5.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__ = __turbopack_context__.i('[project]/src/assets/restaurants/6.jpg.mjs { IMAGE => "[project]/src/assets/restaurants/6.jpg (static in ecmascript)" } [client] (structured image object with data url, ecmascript)');
;
;
;
;
;
;
;
;
;
const restaurants = [
    {
        id: 'restaurant_01',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$1$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'Blaze Pizza',
        time: '11.00 AM - 10.00 PM'
    },
    {
        id: 'restaurant_02',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$2$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'Pizza Ranch',
        time: '09.00 AM - 10.00 PM'
    },
    {
        id: 'restaurant_03',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$3$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'Dion’s Pizza Hut',
        time: '10.00 AM - 12.00 PM'
    },
    {
        id: 'restaurant_04',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$4$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'Royel Burger',
        time: '11.00 AM - 10.00 PM'
    },
    {
        id: 'restaurant_05',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$5$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'KFC Restaurant',
        time: '11.00 AM - 10.00 PM'
    },
    {
        id: 'restaurant_06',
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg$2e$mjs__$7b$__IMAGE__$3d3e$__$225b$project$5d2f$src$2f$assets$2f$restaurants$2f$6$2e$jpg__$28$static__in__ecmascript$2922$__$7d$__$5b$client$5d$__$28$structured__image__object__with__data__url$2c$__ecmascript$29$__["default"],
        name: 'Pizza Hut',
        time: '11.00 AM - 10.00 PM'
    }
];
const Fourth = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Fourth$2f$Fourth$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['section'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                children: [
                    "Top Food ",
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        children: "Restaurant"
                    }, void 0, false, {
                        fileName: "[project]/src/components/Sections/Fourth/Fourth.tsx",
                        lineNumber: 23,
                        columnNumber: 17
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Sections/Fourth/Fourth.tsx",
                lineNumber: 23,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Fourth$2f$Fourth$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['restaurants'],
                children: restaurants.map((restaurant)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Restaurant$2f$Restaurant$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["Restaurant"], {
                        ...restaurant
                    }, restaurant.id, false, {
                        fileName: "[project]/src/components/Sections/Fourth/Fourth.tsx",
                        lineNumber: 26,
                        columnNumber: 38
                    }, ("TURBOPACK compile-time value", void 0)))
            }, void 0, false, {
                fileName: "[project]/src/components/Sections/Fourth/Fourth.tsx",
                lineNumber: 25,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/Sections/Fourth/Fourth.tsx",
        lineNumber: 22,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Fourth;
var _c;
__turbopack_context__.k.register(_c, "Fourth");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Banner/Banner.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "Banner": "Banner-module-scss-module__X_hKIq__Banner",
  "button": "Banner-module-scss-module__X_hKIq__button",
  "inputBlock": "Banner-module-scss-module__X_hKIq__inputBlock",
});
}),
"[project]/src/components/UI/Banner/Banner.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Banner",
    ()=>Banner
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Banner/Banner.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Button/Button.tsx [client] (ecmascript)");
;
;
;
const Banner = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['Banner'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                children: "Subscribe to get the Latest Offer"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                lineNumber: 9,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                children: "Get our daily updates by subscribing to our newspaper, please drop your email below"
            }, void 0, false, {
                fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                lineNumber: 10,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['inputBlock'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
                        type: "text",
                        placeholder: "Enter your email address"
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                        lineNumber: 13,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Button$2f$Button$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['button'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                xmlns: "http://www.w3.org/2000/svg",
                                width: "17",
                                height: "16",
                                viewBox: "0 0 17 16",
                                fill: "none",
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    d: "M10.5239 14.3018C10.2789 14.3018 10.0527 14.1633 9.94216 13.9423L8.01296 10.0839C7.90701 9.87205 7.92521 9.61855 8.05976 9.4229L11.1739 5.2018L6.95216 8.3153C6.75651 8.4505 6.50301 8.4674 6.29111 8.3621L2.43336 6.43355C2.20196 6.3172 2.06091 6.07475 2.07521 5.81605C2.08886 5.55735 2.25591 5.33115 2.49901 5.2421L14.849 0.692097C15.0863 0.605647 15.3534 0.662197 15.5335 0.842247C15.7129 1.021 15.7714 1.2888 15.6836 1.5267L11.1336 13.8767C11.0439 14.1198 10.8184 14.2868 10.5597 14.3005C10.548 14.3011 10.5356 14.3018 10.5239 14.3018Z",
                                    fill: "white"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                                    lineNumber: 16,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                                lineNumber: 15,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            "Subscribe"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                        lineNumber: 14,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Banner/Banner.tsx",
                lineNumber: 12,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Banner/Banner.tsx",
        lineNumber: 8,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Banner;
var _c;
__turbopack_context__.k.register(_c, "Banner");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/UI/Footer/Footer.module.scss [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "bottom": "Footer-module-scss-module__JAafCW__bottom",
  "col": "Footer-module-scss-module__JAafCW__col",
  "current": "Footer-module-scss-module__JAafCW__current",
  "footer": "Footer-module-scss-module__JAafCW__footer",
  "logoname": "Footer-module-scss-module__JAafCW__logoname",
  "title": "Footer-module-scss-module__JAafCW__title",
  "top": "Footer-module-scss-module__JAafCW__top",
});
}),
"[project]/src/components/UI/Footer/Footer.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Footer",
    ()=>Footer
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/components/UI/Footer/Footer.module.scss [client] (css module)");
;
;
const Footer = ()=>{
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("footer", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['footer'],
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['top'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['col'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['logoname'],
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        children: "E"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 9,
                                        columnNumber: 36
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    "Food"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 9,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['current'],
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                        xmlns: "http://www.w3.org/2000/svg",
                                        width: "20",
                                        height: "20",
                                        viewBox: "0 0 18 20",
                                        fill: "none",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                "fill-rule": "evenodd",
                                                "clip-rule": "evenodd",
                                                d: "M11.5 8.50051C11.5 7.11924 10.3808 6 9.00051 6C7.61924 6 6.5 7.11924 6.5 8.50051C6.5 9.88076 7.61924 11 9.00051 11C10.3808 11 11.5 9.88076 11.5 8.50051Z",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 12,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0)),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                "fill-rule": "evenodd",
                                                "clip-rule": "evenodd",
                                                d: "M8.99951 19C7.80104 19 1.5 13.8984 1.5 8.56329C1.5 4.38664 4.8571 1 8.99951 1C13.1419 1 16.5 4.38664 16.5 8.56329C16.5 13.8984 10.198 19 8.99951 19Z",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 13,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0))
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 11,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                        children: "Dhaka, Bangladesh"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 15,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0))
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 10,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['current'],
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                        xmlns: "http://www.w3.org/2000/svg",
                                        width: "20",
                                        height: "20",
                                        viewBox: "0 0 22 22",
                                        fill: "none",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                d: "M13.3516 1.5C17.0526 1.911 19.9766 4.831 20.3916 8.532",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 19,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0)),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                d: "M13.3516 5.04297C15.1226 5.38697 16.5066 6.77197 16.8516 8.54297",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 20,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0)),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                "fill-rule": "evenodd",
                                                "clip-rule": "evenodd",
                                                d: "M10.0315 11.4724C14.0205 15.4604 14.9254 10.8467 17.4653 13.3848C19.9138 15.8328 21.3222 16.3232 18.2188 19.4247C17.8302 19.737 15.3613 23.4943 6.68447 14.8197C-1.99341 6.144 1.76157 3.67244 2.07394 3.28395C5.18377 0.173846 5.66682 1.58938 8.11539 4.03733C10.6541 6.5765 6.04254 7.48441 10.0315 11.4724Z",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 21,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0))
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 18,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                        children: "0943833399"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 23,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0))
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 17,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['current'],
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                        xmlns: "http://www.w3.org/2000/svg",
                                        width: "20",
                                        height: "20",
                                        viewBox: "0 0 22 20",
                                        fill: "none",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                d: "M16.9014 6.85156L12.4581 10.4646C11.6186 11.1306 10.4375 11.1306 9.59797 10.4646L5.11719 6.85156",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 27,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0)),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                                "fill-rule": "evenodd",
                                                "clip-rule": "evenodd",
                                                d: "M15.9089 19C18.9502 19.0084 21 16.5095 21 13.4384V6.57001C21 3.49883 18.9502 1 15.9089 1H6.09114C3.04979 1 1 3.49883 1 6.57001V13.4384C1 16.5095 3.04979 19.0084 6.09114 19H15.9089Z",
                                                stroke: "#363853",
                                                "stroke-width": "1.5",
                                                "stroke-linecap": "round",
                                                "stroke-linejoin": "round"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                                lineNumber: 28,
                                                columnNumber: 8
                                            }, ("TURBOPACK compile-time value", void 0))
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 26,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0)),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                        children: "support@efood.com"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                        lineNumber: 30,
                                        columnNumber: 7
                                    }, ("TURBOPACK compile-time value", void 0))
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 25,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['messangers'],
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                    xmlns: "http://www.w3.org/2000/svg",
                                    width: "195",
                                    height: "39",
                                    viewBox: "0 0 195 39",
                                    fill: "none",
                                    children: [
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                            cx: "19.5",
                                            cy: "19.5",
                                            r: "19.5",
                                            fill: "#EEEEEF"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 34,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                            d: "M16.914 29.7646V20.1331H14.3672V16.6652H16.914V13.7033C16.914 11.3757 18.4184 9.23828 21.8848 9.23828C23.2883 9.23828 24.3261 9.37283 24.3261 9.37283L24.2444 12.6112C24.2444 12.6112 23.1859 12.6009 22.031 12.6009C20.7809 12.6009 20.5806 13.177 20.5806 14.1331V16.6652H24.3437L24.18 20.1331H20.5806V29.7646H16.914Z",
                                            fill: "#363853"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 35,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                            cx: "71.5",
                                            cy: "19.5",
                                            r: "19.5",
                                            fill: "#EEEEEF"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 36,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                            d: "M81.7646 13.2699C81.0098 13.5955 80.1883 13.8299 79.3422 13.9212C80.2207 13.3993 80.8785 12.5748 81.1923 11.6024C80.368 12.0927 79.4649 12.4366 78.5232 12.6187C78.1296 12.1979 77.6536 11.8627 77.1248 11.634C76.596 11.4052 76.0257 11.2878 75.4496 11.2891C73.1184 11.2891 71.2437 13.1786 71.2437 15.4974C71.2437 15.8231 71.2831 16.1487 71.3473 16.462C67.8567 16.2794 64.7436 14.6119 62.674 12.0587C62.2969 12.7028 62.0992 13.4362 62.1017 14.1826C62.1017 15.643 62.8442 16.9307 63.9764 17.688C63.3092 17.6617 62.6575 17.4783 62.0745 17.1527V17.2045C62.0745 19.2495 63.5201 20.9442 65.4467 21.3339C65.0849 21.4279 64.7128 21.4759 64.3391 21.477C64.0652 21.477 63.8062 21.4499 63.5447 21.4129C64.0776 23.0804 65.6292 24.2916 67.4768 24.3311C66.0313 25.4634 64.2207 26.1294 62.2546 26.1294C61.9019 26.1294 61.5762 26.1171 61.2383 26.0776C63.1032 27.274 65.3159 27.9647 67.6989 27.9647C75.4348 27.9647 79.6678 21.5559 79.6678 15.9933C79.6678 15.8107 79.6678 15.6282 79.6555 15.4456C80.4745 14.8462 81.1923 14.1037 81.7646 13.2699Z",
                                            fill: "#363853"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 37,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                            cx: "123.5",
                                            cy: "19.5",
                                            r: "19.5",
                                            fill: "#EEEEEF"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 38,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                            d: "M122.986 16.7603C121.196 16.7603 119.734 18.2214 119.734 20.0117C119.734 21.8021 121.196 23.2631 122.986 23.2631C124.776 23.2631 126.237 21.8021 126.237 20.0117C126.237 18.2214 124.776 16.7603 122.986 16.7603ZM132.738 20.0117C132.738 18.6653 132.75 17.3311 132.674 15.9871C132.599 14.4261 132.242 13.0406 131.101 11.8991C129.957 10.7552 128.574 10.4015 127.013 10.3259C125.666 10.2502 124.332 10.2624 122.988 10.2624C121.642 10.2624 120.308 10.2502 118.964 10.3259C117.403 10.4015 116.017 10.7576 114.876 11.8991C113.732 13.0431 113.378 14.4261 113.302 15.9871C113.227 17.3335 113.239 18.6677 113.239 20.0117C113.239 21.3557 113.227 22.6923 113.302 24.0363C113.378 25.5974 113.734 26.9828 114.876 28.1243C116.02 29.2683 117.403 29.622 118.964 29.6976C120.31 29.7732 121.644 29.761 122.988 29.761C124.335 29.761 125.669 29.7732 127.013 29.6976C128.574 29.622 129.959 29.2658 131.101 28.1243C132.245 26.9804 132.599 25.5974 132.674 24.0363C132.752 22.6923 132.738 21.3581 132.738 20.0117V20.0117ZM122.986 25.0144C120.217 25.0144 117.983 22.7802 117.983 20.0117C117.983 17.2433 120.217 15.009 122.986 15.009C125.754 15.009 127.989 17.2433 127.989 20.0117C127.989 22.7802 125.754 25.0144 122.986 25.0144ZM128.193 15.9725C127.547 15.9725 127.025 15.4505 127.025 14.8041C127.025 14.1578 127.547 13.6358 128.193 13.6358C128.84 13.6358 129.362 14.1578 129.362 14.8041C129.362 14.9576 129.332 15.1096 129.273 15.2515C129.215 15.3933 129.129 15.5222 129.02 15.6307C128.911 15.7392 128.783 15.8253 128.641 15.8839C128.499 15.9426 128.347 15.9727 128.193 15.9725V15.9725Z",
                                            fill: "#363853"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 39,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("circle", {
                                            cx: "175.5",
                                            cy: "19.5",
                                            r: "19.5",
                                            fill: "#EEEEEF"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 40,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0)),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                            d: "M167.289 16.6013C167.289 15.7139 167.444 14.8755 167.75 14.093C168.042 13.3329 168.476 12.6354 169.029 12.0375C169.58 11.4474 170.211 10.9372 170.904 10.5215C171.614 10.0917 172.384 9.76738 173.188 9.55881C174.001 9.34519 174.839 9.23746 175.68 9.23829C176.979 9.23829 178.188 9.51319 179.309 10.0607C180.416 10.5982 181.358 11.4232 182.037 12.4493C182.737 13.493 183.085 14.6736 183.085 15.9899C183.085 16.7792 183.008 17.5515 182.849 18.3066C182.693 19.0613 182.446 19.7941 182.112 20.4887C181.794 21.1611 181.378 21.7826 180.878 22.3331C180.375 22.8749 179.766 23.3075 179.089 23.6039C178.354 23.926 177.559 24.0881 176.757 24.0795C176.199 24.0795 175.642 23.9483 175.092 23.6848C174.543 23.4225 174.148 23.062 173.911 22.6001C173.827 22.9206 173.713 23.3837 173.562 23.9894C173.416 24.594 173.318 24.9841 173.274 25.1609C173.229 25.3365 173.144 25.6297 173.021 26.0358C172.937 26.3361 172.83 26.6294 172.7 26.9129L172.308 27.6817C172.138 28.0116 171.949 28.3309 171.74 28.6376C171.534 28.9365 171.278 29.2935 170.973 29.7041L170.804 29.7646L170.691 29.6414C170.569 28.349 170.506 27.5757 170.506 27.3201C170.506 26.5639 170.596 25.7152 170.774 24.773C170.948 23.832 171.224 22.6491 171.595 21.2267C171.966 19.8054 172.178 18.9693 172.235 18.7218C171.974 18.1891 171.842 17.4933 171.842 16.6378C171.842 15.9545 172.055 15.3146 172.483 14.7123C172.911 14.1124 173.453 13.8124 174.11 13.8124C174.613 13.8124 175.003 13.9789 175.283 14.3131C175.564 14.6462 175.7 15.066 175.7 15.5781C175.7 16.1211 175.52 16.907 175.157 17.9347C174.795 18.9636 174.615 19.7313 174.615 20.2412C174.615 20.7579 174.799 21.1902 175.169 21.529C175.534 21.8679 176.016 22.0516 176.514 22.0411C176.965 22.0411 177.384 21.9385 177.773 21.732C178.156 21.5316 178.487 21.2455 178.741 20.8959C179.295 20.1366 179.689 19.2733 179.901 18.3579C180.011 17.8766 180.095 17.4192 180.148 16.9891C180.204 16.5568 180.228 16.1484 180.228 15.7606C180.228 14.3382 179.776 13.2295 178.878 12.4356C177.976 11.6417 176.801 11.247 175.356 11.247C173.712 11.247 172.338 11.7786 171.237 12.8451C170.135 13.9082 169.581 15.2599 169.581 16.899C169.581 17.2606 169.635 17.6096 169.739 17.9473C169.841 18.2838 169.951 18.5518 170.071 18.7503C170.19 18.9454 170.302 19.1359 170.403 19.3115C170.506 19.4872 170.559 19.6127 170.559 19.6879C170.559 19.9184 170.499 20.2184 170.377 20.5891C170.25 20.9598 170.101 21.1446 169.921 21.1446C169.904 21.1446 169.833 21.132 169.71 21.1058C169.283 20.9784 168.898 20.7403 168.593 20.4157C168.269 20.0792 168.014 19.6834 167.841 19.2499C167.669 18.818 167.534 18.3718 167.44 17.9165C167.337 17.4856 167.287 17.0441 167.289 16.6013V16.6013Z",
                                            fill: "#363853"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                            lineNumber: 41,
                                            columnNumber: 8
                                        }, ("TURBOPACK compile-time value", void 0))
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                    lineNumber: 33,
                                    columnNumber: 7
                                }, ("TURBOPACK compile-time value", void 0))
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 32,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 8,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['col'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['title'],
                                children: "Service"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 46,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "How it works"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 47,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Home delivery"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 48,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Products"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 49,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Menu"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 50,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 45,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['col'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['title'],
                                children: "Company"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 53,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "About us"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 54,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "News"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 55,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Our trusted partner"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 56,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "New users FAQ"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 57,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 52,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['col'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['title'],
                                children: "Supports"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 60,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Help center"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 61,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Feedback"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 62,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Contact us"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 63,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Terms conditions"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 64,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 59,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['col'],
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['title'],
                                children: "Resources"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 67,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Download app"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 68,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Blog"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 69,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "What’s new"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 70,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Sitemap"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 71,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 66,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                lineNumber: 7,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0)),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"]['bottom'],
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                        children: "© 2021 EFood - All rights reserved."
                    }, void 0, false, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 75,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Privacy"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 77,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Security"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 78,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0)),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                children: "Terms"
                            }, void 0, false, {
                                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                                lineNumber: 79,
                                columnNumber: 6
                            }, ("TURBOPACK compile-time value", void 0))
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                        lineNumber: 76,
                        columnNumber: 5
                    }, ("TURBOPACK compile-time value", void 0))
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/UI/Footer/Footer.tsx",
                lineNumber: 74,
                columnNumber: 4
            }, ("TURBOPACK compile-time value", void 0))
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/UI/Footer/Footer.tsx",
        lineNumber: 6,
        columnNumber: 3
    }, ("TURBOPACK compile-time value", void 0));
};
_c = Footer;
var _c;
__turbopack_context__.k.register(_c, "Footer");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/pages/index.tsx [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Home
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$head$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/head.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[next]/internal/font/google/rubik_29d59658.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$styles$2f$Home$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/src/styles/Home.module.scss [client] (css module)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/Sections/First/First.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Second/Second.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Third/Third.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Fourth$2f$Fourth$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/Sections/Fourth/Fourth.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Banner/Banner.tsx [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/UI/Footer/Footer.tsx [client] (ecmascript)");
;
;
;
;
;
;
;
;
;
;
function Home() {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["Fragment"], {
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$head$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("title", {
                        children: "Delivery Food App"
                    }, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 21,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "description",
                        content: "Created by Arslan Asadullaev <letriders@gmail.com>"
                    }, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 22,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "viewport",
                        content: "width=device-width, initial-scale=1"
                    }, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 23,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("link", {
                        rel: "icon",
                        href: "/favicon.ico"
                    }, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 24,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/pages/index.tsx",
                lineNumber: 20,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "".concat(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$styles$2f$Home$2e$module$2e$scss__$5b$client$5d$__$28$css__module$29$__["default"].page, " ").concat(__TURBOPACK__imported__module__$5b$next$5d2f$internal$2f$font$2f$google$2f$rubik_29d59658$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"].variable),
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$First$2f$First$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 29,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Second$2f$Second$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["default"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 30,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Third$2f$Third$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["Third"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 31,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Sections$2f$Fourth$2f$Fourth$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["Fourth"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 32,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Banner$2f$Banner$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["Banner"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 33,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$UI$2f$Footer$2f$Footer$2e$tsx__$5b$client$5d$__$28$ecmascript$29$__["Footer"], {}, void 0, false, {
                        fileName: "[project]/src/pages/index.tsx",
                        lineNumber: 34,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/pages/index.tsx",
                lineNumber: 26,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true);
}
_c = Home;
var _c;
__turbopack_context__.k.register(_c, "Home");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[next]/entry/page-loader.ts { PAGE => \"[project]/src/pages/index.tsx [client] (ecmascript)\" } [client] (ecmascript)", ((__turbopack_context__, module, exports) => {

const PAGE_PATH = "/";
(window.__NEXT_P = window.__NEXT_P || []).push([
    PAGE_PATH,
    ()=>{
        return __turbopack_context__.r("[project]/src/pages/index.tsx [client] (ecmascript)");
    }
]);
// @ts-expect-error module.hot exists
if (module.hot) {
    // @ts-expect-error module.hot exists
    module.hot.dispose(function() {
        window.__NEXT_P.push([
            PAGE_PATH
        ]);
    });
}
}),
"[hmr-entry]/hmr-entry.js { ENTRY => \"[project]/src/pages/index\" }", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.r("[next]/entry/page-loader.ts { PAGE => \"[project]/src/pages/index.tsx [client] (ecmascript)\" } [client] (ecmascript)");
}),
]);

//# sourceMappingURL=%5Broot-of-the-server%5D__65f5862e._.js.map