export function marginChange(m, buy, lot) {
    // Margin is rounded per symbol before differencing in the C# host.
    const cents = (lots) => Math.round(Math.abs(lots) * m.unitMargin * 100 + 1e-7);
    return (cents(m.net + (buy ? lot : -lot)) - cents(m.net)) / 100;
}
