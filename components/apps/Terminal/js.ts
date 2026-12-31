import { type QuickJSContext } from "quickjs-emscripten";

type Output = boolean | number | object | string | undefined;

const addConsole = (
  vm: QuickJSContext,
  printOutput: (output: Output) => void
): void => {
  const logHandle = vm.newFunction("log", (...args) =>
    // eslint-disable-next-line unicorn/no-array-callback-reference, @typescript-eslint/unbound-method
    args.map(vm.dump).forEach(printOutput)
  );
  const consoleHandle = vm.newObject();

  vm.setProp(consoleHandle, "error", logHandle);
  vm.setProp(consoleHandle, "log", logHandle);
  vm.setProp(consoleHandle, "warn", logHandle);
  vm.setProp(vm.global, "console", consoleHandle);

  consoleHandle.dispose();
  logHandle.dispose();
};

const addWindow = (vm: QuickJSContext): void => {
  vm.setProp(vm.global, "window", vm.global);
};

export const runJs = async (
  code: string,
  printLn: (message: string) => void
): Promise<void> => {
  if (!code) return;

  const { getQuickJS } = await import("quickjs-emscripten");
  const vm = (await getQuickJS()).newContext();
  const printOutput = (output: Output): void => {
    if (typeof output === "object") {
      printLn(JSON.stringify(output));
    } else if (output !== undefined) {
      printLn(output.toString());
    }
  };

  try {
    addConsole(vm, printOutput);
    addWindow(vm);

    const result = vm.evalCode(code);

    if (result.error) {
      const { message, name, stack } = vm.dump(result.error) as Error;

      result.error.dispose();
      printOutput(`${name}: ${message}\n${stack}`);
    } else {
      const output = vm.dump(result.value) as Output;

      // Reading a Promise already disposes it
      if (result.value.alive) result.value.dispose();
      printOutput(output);
    }
  } finally {
    vm.dispose();
  }
};
