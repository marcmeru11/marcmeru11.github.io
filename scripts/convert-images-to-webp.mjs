import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const imageDir = path.join(root, 'assets', 'img');
const supported = new Set(['.png', '.jpg', '.jpeg']);
const files = (await fs.readdir(imageDir, { withFileTypes: true }))
    .filter(entry => entry.isFile() && supported.has(path.extname(entry.name).toLowerCase()))
    .map(entry => entry.name);

const replacements = new Map();

for (const filename of files) {
    const source = path.join(imageDir, filename);
    const outputName = filename.replace(/\.(png|jpe?g)$/i, '.webp');
    const output = path.join(imageDir, outputName);

    await sharp(source)
        .rotate()
        .webp({ quality: 82, effort: 5 })
        .toFile(output);

    replacements.set(filename, outputName);
}

const textExtensions = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.webmanifest']);
async function rewriteReferences(directory) {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
        if (entry.name === '.git' || entry.name === 'node_modules') continue;
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            await rewriteReferences(fullPath);
        } else if (textExtensions.has(path.extname(entry.name).toLowerCase())) {
            let content = await fs.readFile(fullPath, 'utf8');
            const original = content;
            for (const [oldName, newName] of replacements) {
                content = content.replaceAll(oldName, newName);
            }
            if (fullPath.endsWith(path.join('index.html'))) {
                content = content.replace('type="image/x-icon" href="assets/img/favicon.webp"', 'type="image/webp" href="assets/img/favicon.webp"');
            }
            if (content !== original) await fs.writeFile(fullPath, content);
        }
    }
}

await rewriteReferences(root);

for (const filename of files) {
    await fs.unlink(path.join(imageDir, filename));
}

console.log(`Converted ${files.length} raster images to WebP and updated references.`);
