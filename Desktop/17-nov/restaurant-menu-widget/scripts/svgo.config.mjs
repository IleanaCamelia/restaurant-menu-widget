export default {
  multipass: true,
  js2svg: { pretty: false },
  plugins: [
    "preset-default",
    { name: "removeDimensions", active: true },
    { name: "removeXMLNS", active: true }
  ]
};
