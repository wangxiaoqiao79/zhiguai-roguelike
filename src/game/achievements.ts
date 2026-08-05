
import type { RunState, SaveData } from './types';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number;
  maxProgress: number;
  hidden?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_run', name: '初入江湖', description: '开始你的第一次修行。', icon: '🌱', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'first_win', name: '功德圆满', description: '成功通关一次。', icon: '🏆', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'three_wins', name: '三花聚顶', description: '通关三次。', icon: '🌸', unlocked: false, progress: 0, maxProgress: 3 },
  { id: 'five_wins', name: '五行圆满', description: '通关五次。', icon: '⭐', unlocked: false, progress: 0, maxProgress: 5 },
  { id: 'ten_wins', name: '十全十美', description: '通关十次。', icon: '💎', unlocked: false, progress: 0, maxProgress: 10 },
  { id: 'perfect_run', name: '完美修行', description: '以满血状态通关。', icon: '❤️', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'no_damage', name: '金刚不坏', description: '不受到任何伤害通关。', icon: '🛡️', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'speed_run', name: '一日千里', description: '在30分钟内通关。', icon: '⚡', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'card_collector', name: '卡牌大师', description: '收集所有卡牌。', icon: '📚', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'relic_collector', name: '寻宝专家', description: '收集所有遗物。', icon: '🔮', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'enemy_killer', name: '除魔卫道', description: '击败所有类型的敌人。', icon: '⚔️', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'event_master', name: '阅历丰富', description: '经历所有随机事件。', icon: '📖', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'max_hp', name: '气血旺盛', description: '达到100点最大生命值。', icon: '💪', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'deck_size', name: '万法归一', description: '拥有50张以上卡牌的牌组。', icon: '📊', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'gold_finder', name: '腰缠万贯', description: '在单次运行中积累1000铜钱。', icon: '💰', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'elite_hunter', name: '精英猎手', description: '击败100个精英敌人。', icon: '👹', unlocked: false, progress: 0, maxProgress: 100 },
  { id: 'boss_killer', name: '斩妖除魔', description: '击败所有Boss。', icon: '🐉', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'starter_deck', name: '初心不改', description: '仅使用初始牌组通关。', icon: '✨', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'curse_run', name: '负重前行', description: '携带10张诅咒牌通关。', icon: '😈', unlocked: false, progress: 0, maxProgress: 1 },
  { id: 'upgrade_master', name: '炉火纯青', description: '升级50张卡牌。', icon: '⬆️', unlocked: false, progress: 0, maxProgress: 50 },
  // 隐藏成就
  { id: 'monk_win', name: '僧道双修', description: '使用道士职业通关。', icon: '🙏', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'sorcerer_win', name: '巫术精通', description: '使用巫士职业通关。', icon: '🔮', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'alchemist_win', name: '炼丹宗师', description: '使用炼魔士职业通关。', icon: '⚗️', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'ascension_10', name: '飞升证道', description: '达到10阶进阶。', icon: '🧘', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'four_act', name: '黄泉归来', description: '通关第四幕。', icon: '🌿', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'all_relics', name: '万遗归宗', description: '在一次旅途中获得所有遗物。', icon: '🎴', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'potion_blender', name: '百药调和', description: '同时使用所有类型的药水。', icon: '🧪', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
  { id: 'talisman_master', name: '符箓大师', description: '在一次旅途中装备过所有符箓。', icon: '📜', unlocked: false, progress: 0, maxProgress: 1, hidden: true },
];

export type AchievementId = typeof ACHIEVEMENTS[number]['id'];

export function getAchievement(id: AchievementId): Achievement | undefined {
  return ACHIEVEMENTS.find(a => a.id === id);
}

export function checkAchievements(saveData: SaveData, runState?: RunState): Achievement[] {
  const achievements = [...ACHIEVEMENTS];

  if (saveData.completedRuns >= 1) {
    achievements.find(a => a.id === 'first_run')!.unlocked = true;
  }

  if (saveData.completedRuns >= 1) {
    achievements.find(a => a.id === 'first_win')!.unlocked = true;
    achievements.find(a => a.id === 'first_win')!.progress = 1;
  }

  achievements.find(a => a.id === 'three_wins')!.progress = Math.min(saveData.completedRuns, 3);
  if (saveData.completedRuns >= 3) {
    achievements.find(a => a.id === 'three_wins')!.unlocked = true;
  }

  achievements.find(a => a.id === 'five_wins')!.progress = Math.min(saveData.completedRuns, 5);
  if (saveData.completedRuns >= 5) {
    achievements.find(a => a.id === 'five_wins')!.unlocked = true;
  }

  achievements.find(a => a.id === 'ten_wins')!.progress = Math.min(saveData.completedRuns, 10);
  if (saveData.completedRuns >= 10) {
    achievements.find(a => a.id === 'ten_wins')!.unlocked = true;
  }

  if (runState) {
    if (runState.maxHp >= 100) {
      achievements.find(a => a.id === 'max_hp')!.unlocked = true;
    }

    if (runState.deck.length >= 50) {
      achievements.find(a => a.id === 'deck_size')!.unlocked = true;
    }

    if (runState.gold >= 1000) {
      achievements.find(a => a.id === 'gold_finder')!.unlocked = true;
    }

    // 隐藏成就检查
    if (runState.character === 'monk') {
      achievements.find(a => a.id === 'monk_win')!.unlocked = true;
    }
    if (runState.character === 'sorcerer') {
      achievements.find(a => a.id === 'sorcerer_win')!.unlocked = true;
    }
    if (runState.character === 'alchemist') {
      achievements.find(a => a.id === 'alchemist_win')!.unlocked = true;
    }
    if (runState.ascensionLevel >= 10) {
      achievements.find(a => a.id === 'ascension_10')!.unlocked = true;
    }
    if (runState.act >= 4) {
      achievements.find(a => a.id === 'four_act')!.unlocked = true;
    }
  }

  return achievements;
}

export function getUnlockedCount(achievements: Achievement[]): number {
  return achievements.filter(a => a.unlocked).length;
}

export function formatProgress(achievement: Achievement): string {
  if (achievement.maxProgress === 1) {
    return achievement.unlocked ? '已完成' : '未完成';
  }
  return `${achievement.progress}/${achievement.maxProgress}`;
}

