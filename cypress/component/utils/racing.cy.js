import {
  carBlockReason,
  formatGap,
  formatLapTime,
  localChecksum,
  nextLicense,
  parseLapTime,
} from '../../../src/utils/racing';

describe('utils/racing — клієнтська бізнес-логіка', () => {
  it('formatLapTime / parseLapTime — взаємно обернені', () => {
    expect(formatLapTime(228210)).to.eq('3:48.210');
    expect(formatLapTime(65005)).to.eq('1:05.005');
    expect(formatLapTime(null)).to.eq('—');
    expect(parseLapTime('3:47.905')).to.eq(227905);
    expect(parseLapTime(' 10:00.000 ')).to.eq(600000);
    ['3.47', '3:60.000', '3:47.9', 'abc', ''].forEach((t) => expect(parseLapTime(t)).to.be.null);
  });

  it('formatGap', () => {
    expect(formatGap(0)).to.eq('LEADER');
    expect(formatGap(794)).to.eq('+0.794s');
  });

  it('nextLicense — скільки RP до наступної ліцензії', () => {
    expect(nextLicense(0)).to.deep.equal({ code: 'CLUB', need: 100 });
    expect(nextLicense(250)).to.deep.equal({ code: 'PRO', need: 50 });
    expect(nextLicense(300)).to.be.null;
  });

  it('carBlockReason — клас на сервері і ліцензія', () => {
    const supra = { carClass: 'S' };
    expect(carBlockReason(supra, { allowedClasses: ['S', 'A', 'B'] })).to.be.null;
    expect(carBlockReason(supra, { allowedClasses: ['B'] })).to.eq(
      'Class S requires a higher license'
    );
    expect(
      carBlockReason(supra, { allowedClasses: ['S'], server: { allowedClasses: ['A', 'B'] } })
    ).to.eq('Class S not allowed on this node');
    expect(carBlockReason(supra)).to.eq('Class S requires a higher license');
  });

  it('localChecksum — застарілий мод дає іншу суму', () => {
    expect(localChecksum({ sha256: 'abc' })).to.eq('abc');
    expect(localChecksum({ sha256: 'abc' }, true)).to.eq('0'.repeat(64));
  });
});
