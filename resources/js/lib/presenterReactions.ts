// FR771B was not retained. The suffix distinguishes takes, not different reactions.
export function isReaction(id: string) {
    return /^FR(?:771A|(?:77[2-9]|7[89]\d|800)[AB])$/.test(id);
}

export function reactionFamily(id: string) {
    return isReaction(id) ? id.slice(0, 5) : id;
}

// Anchors are supplied only by existing public screen transitions.
const reactions: Record<string, number[]> = {
    FR746: [771, 772, 773, 774],
    FR744: [792, 794, 799],
    FR748: [780, 795],
    FR749: [778, 788],
    FR750: [777, 789, 793],
    FR111: [776, 779, 792],
    FR112: [776, 793],
    FR085: [781, 791],
    FR087: [782, 784, 794],
    FR091: [778, 788],
    FR092: [781, 791],
    FR712: [779, 780],
    FR028: [775, 782, 785],
    FR071: [783, 786, 787],
    FR077: [786, 787],
    FR079: [789, 793],
    FR122: [790, 796, 797, 798, 799],
    FR134: [795, 796, 798],
    FR131: [796, 798, 800],
};

export function reactionTakes(ids: string[]) {
    return ids
        .flatMap((id) => reactions[id] ?? [])
        .flatMap((n) =>
            n === 771 ? ['FR771A'] : ['FR' + n + 'A', 'FR' + n + 'B'],
        );
}
