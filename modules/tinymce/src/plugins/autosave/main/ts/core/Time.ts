import { Optional } from '@ephox/katamari';

const multiples: Record<string, number> = {
  s: 1000,
  m: 60000
};

const timePattern = /^(\d+)([ms]?)$/;

const parse = (timeString: string): Optional<number> =>
  Optional.from(timePattern.exec(timeString)).map(([ _, amount, unit ]) =>
    parseInt(amount, 10) * (unit ? multiples[unit] : 1));

export {
  parse
};
