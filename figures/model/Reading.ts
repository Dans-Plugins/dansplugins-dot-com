/** What one request to an outside service learned. */
export interface Reading<T> {
    /**
     * Whether the service settled the question, "there is nothing here"
     * included. False when it is worth asking again soon.
     */
    answered: boolean;
    /** The figure, or undefined when there is none. */
    value: T | undefined;
}
