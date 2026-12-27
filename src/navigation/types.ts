import type { NativeStackScreenProps } from '@react-navigation/native-stack';

/** Screens in the root native stack. */
export type RootStackParamList = {
  Home: undefined;
  Editor: { projectId: string; openExport?: boolean };
  Settings: undefined;
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;
