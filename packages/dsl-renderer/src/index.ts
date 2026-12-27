// violations-suppress: ts/no-barrel-index npm package public API entry point - necessary for published package consumers
// violations-suppress-start: ts/no-export-star published package barrel uses export* intentionally
export { defineRoutes } from './routing/routeBuilder.js';
export type { HttpMethod, RouteContract, PathRoutes, ApiRoutes, PathsForMethod, RouteParams, RouteQuery, RouteBody, RouteResponse } from './routing/routeBuilder.js';
export { DslRenderer, renderChildren, resolveExpressionValue, resolveExpressionsDeep, coerceProp, coerceStringList, coerceDate, reportBoundEntry, resetBoundEntryReports, pickPropSchema, isDevelopment } from './engine/DslRenderer.js';
export type { PropKind } from './engine/coerceProp.js';
export type { BoundEntryProblem } from './engine/warnings/boundEntryReport.js';
export type { RenderContext, RendererProps } from './engine/DslRenderer.js';
export { LazyBoundary } from './engine/boundaries/LazyBoundary.js';
export { createRegistry } from './ComponentRegistry.js';
export type { ComponentRegistry, ComponentRegistryEntry, RegistryRenderProps } from './ComponentRegistry.js';
export { GenericPageRunner } from './pageRunner/GenericPageRunner.js';
export { ConfirmProvider, useConfirm } from './feedback/confirm.js';
export type { Confirm, ConfirmProviderProps } from './feedback/confirm.js';
export { UnknownComponentProvider } from './registry/unknownComponent.js';
export type { RenderUnknownComponent, UnknownComponentProviderProps } from './registry/unknownComponent.js';
export { NotifierProvider, useNotifier } from './feedback/notifier.js';
export type { Notification, Notify, NotifierProviderProps } from './feedback/notifier.js';
export type { GenericPageRunnerProps } from './pageRunner/GenericPageRunner.js';
export type { ActionErrorInfo, ActionSpec } from './pageRunner/pageRunnerUtils.js';
export { useQuery } from './pageRunner/useQuery.js';
export type { QueryRunner, QueryState, UseQueryOptions } from './pageRunner/useQuery.js';
export type { LoadFailure, LoadFailureTrigger, ShouldNotifyLoadFailure, SourceError } from './pageRunner/loadFailureNotice.js';
export { computeRegistryFingerprint } from './registry/registryHash.js';
export { COMPILED_DSL_FORMAT_VERSION } from './compiledDslArtifact.js';
export type { CompiledDslArtifact, CompiledDslDiagnostic } from './compiledDslArtifact.js';

// Source types: what a host registers to read a `$sources` entry written with `$type`.
export type { SourceEmitter, SourceType, SourceTypeDescriptor, SourceTypeProblem, SourceTypes, TypeExpression, TypeOfError } from './hostTypes/sourceTypes.js';

// Action types: what a host registers to execute a `$actions` / `$queries` entry written with `$type`.
export type { ActionCall, ActionType, ActionTypeDescriptor, ActionTypeProblem, ActionTypes, RunHandler } from './hostTypes/actionTypes.js';
