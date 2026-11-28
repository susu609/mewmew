const required = ['mewgenics.exe', 'resources.gpak', 'steam_api64.dll'];

export function openGameFolder(files) {
    const entries = new Map();
    for (const file of files) {
        const path = file.webkitRelativePath.split('/').slice(1).join('/').toLowerCase();
        if (path) entries.set(path, file);
    }
    const missing = required.filter((name) => !entries.get(name)?.size);
    if (missing.length) throw new Error('Thiếu tệp ở thư mục gốc: ' + missing.join(', '));

    return {
        resourceSize: entries.get('resources.gpak').size,
        async read(path, offset, length) {
            const file = entries.get(path.toLowerCase());
            if (!file) throw new Error('Không tìm thấy ' + path);
            if (!Number.isSafeInteger(offset) || offset < 0 ||
                !Number.isSafeInteger(length) || length < 0 || length > 1024 * 1024) {
                throw new RangeError('Mỗi lượt đọc tối đa 1 MiB và phải dùng offset hợp lệ.');
            }
            const start = Math.min(offset, file.size);
            return file.slice(start, start + Math.min(length, file.size - start)).arrayBuffer();
        },
    };
}

const picker = document.querySelector('#folder');
const status = document.querySelector('#status');
picker.addEventListener('change', async () => {
    const selection = picker.files;
    try {
        const game = openGameFolder(selection);
        await game.read('resources.gpak', 0, 1);
        if (picker.files !== selection) return;
        status.textContent = 'Đã đọc thử resources.gpak (' +
            game.resourceSize.toLocaleString('vi-VN') +
            ' byte). Đang chờ tích hợp thư mục với Wine.';
    } catch (error) {
        if (picker.files === selection) status.textContent = error.message;
    }
});
