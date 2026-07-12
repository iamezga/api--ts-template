/**
 * @interface UseCaseResponseInterface
 * @description Defines the standard return interface for all use cases.
 * This interface is generic, allowing the 'data' payload and 'metadata' to be strongly typed
 * for each specific use case, while 'Record<string, unknown>' serves as the default.
 *
 * @template TData - The type of the 'data' payload. Defaults to Record<string, unknown>.
 * @template TMetadata - The type of the 'metadata' payload. Defaults to Record<string, unknown>.
 */
export interface UseCaseResponseInterface<
	TData = Record<string, unknown>,
	TMetadata = Record<string, unknown>
> {
	/**
	 * The main data payload of the use case's response.
	 */
	data: TData
	/**
	 * Optional extra or related metadata for the response (e.g., pagination details, status messages).
	 */
	metadata?: TMetadata
}
