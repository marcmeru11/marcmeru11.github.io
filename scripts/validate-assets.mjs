import { access } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const projects = JSON.parse(await readFile('assets/proyects.json', 'utf8'));
const errors = [];
const ids = new Set();

for (const project of projects) {
    if (ids.has(project.id)) errors.push(`Duplicate project id: ${project.id}`);
    ids.add(project.id);

    for (const field of ['github', 'link']) {
        const value = project[field];
        if (!value) continue;
        try {
            const url = new URL(value);
            if (!['http:', 'https:'].includes(url.protocol)) {
                errors.push(`${project.title}: ${field} must use HTTP or HTTPS`);
            }
        } catch {
            errors.push(`${project.title}: invalid ${field} URL: ${value}`);
        }
    }

    if (project.image) {
        if (/^(https?:)?\/\//i.test(project.image)) {
            try {
                const url = new URL(project.image, 'https://validation.invalid');
                if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
            } catch {
                errors.push(`${project.title}: invalid image URL: ${project.image}`);
            }
        } else {
            const imagePath = path.resolve(project.image);
            try {
                await access(imagePath);
            } catch {
                errors.push(`${project.title}: image file not found: ${project.image}`);
            }
        }
    }
}

if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
}
console.log(`Validated ${projects.length} projects, unique IDs, link formats and local image files.`);
