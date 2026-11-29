// get.sh: the one copy-paste command (curl … get.sh | bash).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, bash, fakeBin, tempDir } from "./install-helpers";

const GET = join(ROOT, "get.sh");

describe("get.sh", () => {
  it("is valid bash and the README shows it as the first command", () => {
    expect(bash(["-n", GET], { PATH: "/usr/bin:/bin" }).status).toBe(0);
    const readme = readFileSync(join(ROOT, "README.md"), "utf8");
    const first = readme.match(/```bash\n(.+)\n```/);
    expect(first?.[1]).toBe("curl -fsSL https://raw.githubusercontent.com/JI-s-BS/morphix/main/get.sh | bash");
  });

  it("clones into MORPHIX_DIR and runs ./install.sh with the options, or pulls when already cloned", () => {
    const dir = tempDir("get");
    const bin = join(dir, "bin");
    const target = join(dir, "morphix");
    // fake git: clone creates the folder with an install.sh that prints its arguments
    fakeBin(bin, "git", `
if [[ "$1" == clone ]]; then mkdir -p "\${@: -1}/.git"; printf '#!/usr/bin/env bash\\necho "install.sh $*"\\n' > "\${@: -1}/install.sh"; chmod +x "\${@: -1}/install.sh"; echo cloned
elif [[ "$1" == -C ]]; then echo "pulled $2"; fi`);
    const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, MORPHIX_DIR: target };
    const first = bash([GET, "--user"], env);
    expect(first.out).toMatch(/Downloading Morphix/);
    expect(first.out).toMatch(/install\.sh --user/);
    const again = bash([GET], env);
    expect(again.out).toMatch(/Updating/);
    expect(again.out).toMatch(/pulled/);
  });

  it("refuses to overwrite a folder that isn't a Morphix clone", () => {
    const dir = tempDir("get2");
    const r = bash([GET], { PATH: "/usr/bin:/bin", HOME: dir, MORPHIX_DIR: dir });
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/isn't a Morphix clone/);
  });
});
