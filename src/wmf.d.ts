declare module 'wmf' {
    export function draw_canvas(data: Uint8Array, canvas: HTMLCanvasElement): void;
    export function render_canvas(actions: unknown, canvas: HTMLCanvasElement): void;
    export function get_actions(data: Uint8Array): unknown;
    export function image_size(data: Uint8Array): [number, number];
}
