export class httpError extends Error {
    SQLSTATE;
    constructor(SQLSTATE, message) {
        super(message);
        this.SQLSTATE = SQLSTATE;
    }
}
//# sourceMappingURL=errorClass.js.map