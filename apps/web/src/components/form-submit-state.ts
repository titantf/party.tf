interface SubmitState {
	canSubmit: boolean;
	isSubmitting: boolean;
}

export const selectSubmitState = (state: SubmitState): SubmitState => ({
	canSubmit: state.canSubmit,
	isSubmitting: state.isSubmitting,
});
