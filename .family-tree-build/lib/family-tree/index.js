"use strict";
/**
 * Public API of the family / house visualisation.
 *
 * The graph construction (`build*Graph`) and the layout (`layout*Graph`) are
 * completely independent of React - the React components only translate the
 * result into React Flow nodes / edges.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ageFromDob = void 0;
__exportStar(require("./types"), exports);
__exportStar(require("./age"), exports);
__exportStar(require("./relationship"), exports);
__exportStar(require("./graph"), exports);
__exportStar(require("./layout"), exports);
var age_1 = require("./age");
Object.defineProperty(exports, "ageFromDob", { enumerable: true, get: function () { return age_1.calculateAge; } });
