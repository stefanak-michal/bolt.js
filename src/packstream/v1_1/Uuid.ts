const UUID_REGEX = /^[a-f\d]{8}-([a-f\d]{4}-){3}[a-f\d]{12}$/i;

export class Uuid {
    public readonly value: string;

    constructor(value: string) {
        if (!UUID_REGEX.test(value)) {
            throw new Error('UUID has invalid format');
        }
        this.value = value;
    }

    toString(): string {
        return this.value;
    }
}
