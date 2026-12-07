export class httpError extends Error{
    SQLSTATE: string

    constructor(SQLSTATE: string, message?: string){
        super(message);
        this.SQLSTATE = SQLSTATE;
    }
}