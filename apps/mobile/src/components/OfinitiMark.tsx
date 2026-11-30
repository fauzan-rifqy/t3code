import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

export const OFINITI_BRAND_MARK_COLOR = "#7772F1";

export function OfinitiMark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  return (
    <Svg
      accessibilityLabel="Ofiniti"
      height={props.height}
      width={(props.height * 170) / 151}
      viewBox="0 0 170 151"
    >
      <ThemedPath
        d="M140.4 0.154596V29.4234C140.4 69.9179 119.251 84.4031 95.721 85.7012L95.3242 15.3961C95.37 11.251 95.8735 10.34 101.962 0H67.0336C72.8016 9.81615 73.5569 11.1144 73.6485 14.7812L74.0453 85.4507C47.6087 84.1298 29.1146 70.4645 29.1146 34.434V0.157626H0C6.3402 10.9531 6.63775 11.4314 6.63775 16.1231V16.5786V38.3741C6.63775 84.6762 39.4145 102.282 73.7706 103.603V136.942C73.5188 139.903 72.3744 141.839 67.2015 150.653H73.7706H78.1882H102.359C96.2017 140.199 95.7668 139.402 95.721 135.12V103.58C135.113 101.485 163.129 77.7981 163.129 31.7693V16.5528H163.151V16.1201C163.151 11.4511 163.449 10.9501 169.789 0.154596H140.4Z"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
