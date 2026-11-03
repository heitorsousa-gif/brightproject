package br.com.brightbee.meumod.client.carro;

import java.util.EnumSet;

import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.core.Direction;

/**
 * Modelo do Sandero. GERADO por ferramentas/sandero.py (mude lá e rode de novo).
 * Unidade: 1/32 de bloco; frente em -Z, chão em y=48.
 */
public class SanderoModel extends EntityModel<SanderoRenderState> {
	private final ModelPart vidros;
	private final ModelPart[] dianteiras;
	private final ModelPart[] rodas;

	public SanderoModel(ModelPart root) {
		super(root);
		this.vidros = root.getChild("vidros");
		this.dianteiras = new ModelPart[] {root.getChild("roda_de"), root.getChild("roda_dd")};
		this.rodas = new ModelPart[] {root.getChild("roda_de"), root.getChild("roda_dd"), root.getChild("roda_te"),
				root.getChild("roda_td")};
	}

	@Override
	public void setupAnim(SanderoRenderState state) {
		super.setupAnim(state);
		this.vidros.visible = !state.motoristaDentro;
		for (ModelPart roda : this.rodas) {
			roda.xRot = state.giroRodas;
		}
		for (ModelPart roda : this.dianteiras) {
			roda.yRot = state.esterco;
		}
	}

	public static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition carroceria = root.addOrReplaceChild("carroceria", CubeListBuilder.create(), PartPose.offset(0F, 0F, 0F));
		carroceria.addOrReplaceChild("capo_cintura", CubeListBuilder.create().texOffs(0, 0).addBox(-28F, 16F, -60F, 56F, 8F, 124F), PartPose.ZERO);
		carroceria.addOrReplaceChild("nariz", CubeListBuilder.create().texOffs(669, 245).addBox(-28F, 18F, -64F, 56F, 6F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("saia_meio", CubeListBuilder.create().texOffs(0, 133).addBox(-28F, 24F, -28F, 56F, 18F, 56F), PartPose.ZERO);
		carroceria.addOrReplaceChild("saia_frente", CubeListBuilder.create().texOffs(514, 208).addBox(-28F, 24F, -64F, 56F, 18F, 12F), PartPose.ZERO);
		carroceria.addOrReplaceChild("saia_tras", CubeListBuilder.create().texOffs(651, 208).addBox(-28F, 24F, 52F, 56F, 18F, 12F), PartPose.ZERO);
		carroceria.addOrReplaceChild("caixa_roda_f", CubeListBuilder.create().texOffs(627, 133).addBox(-20F, 24F, -52F, 40F, 16F, 24F), PartPose.ZERO);
		carroceria.addOrReplaceChild("caixa_roda_t", CubeListBuilder.create().texOffs(756, 133).addBox(-20F, 24F, 28F, 40F, 16F, 24F), PartPose.ZERO);
		carroceria.addOrReplaceChild("labio_frente", CubeListBuilder.create().texOffs(336, 268).addBox(-28F, 38F, -65F, 56F, 4F, 1F), PartPose.ZERO);
		carroceria.addOrReplaceChild("labio_tras", CubeListBuilder.create().texOffs(451, 268).addBox(-28F, 38F, 64F, 56F, 4F, 1F), PartPose.ZERO);
		carroceria.addOrReplaceChild("friso_e", CubeListBuilder.create().texOffs(225, 133).addBox(28F, 32F, -26F, 1F, 2F, 52F), PartPose.ZERO);
		carroceria.addOrReplaceChild("friso_d", CubeListBuilder.create().texOffs(332, 133).addBox(-29F, 32F, -26F, 1F, 2F, 52F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco-52_e", CubeListBuilder.create().texOffs(107, 268).addBox(24F, 24F, -52F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco-52_d", CubeListBuilder.create().texOffs(122, 268).addBox(-28F, 24F, -52F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco-31_e", CubeListBuilder.create().texOffs(137, 268).addBox(24F, 24F, -31F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco-31_d", CubeListBuilder.create().texOffs(152, 268).addBox(-28F, 24F, -31F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco28_e", CubeListBuilder.create().texOffs(167, 268).addBox(24F, 24F, 28F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco28_d", CubeListBuilder.create().texOffs(182, 268).addBox(-28F, 24F, 28F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco49_e", CubeListBuilder.create().texOffs(197, 268).addBox(24F, 24F, 49F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco49_d", CubeListBuilder.create().texOffs(212, 268).addBox(-28F, 24F, 49F, 4F, 3F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b-52_e", CubeListBuilder.create().texOffs(581, 268).addBox(24F, 27F, -52F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b-52_d", CubeListBuilder.create().texOffs(594, 268).addBox(-28F, 27F, -52F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b-30_e", CubeListBuilder.create().texOffs(607, 268).addBox(24F, 27F, -30F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b-30_d", CubeListBuilder.create().texOffs(620, 268).addBox(-28F, 27F, -30F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b28_e", CubeListBuilder.create().texOffs(633, 268).addBox(24F, 27F, 28F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b28_d", CubeListBuilder.create().texOffs(646, 268).addBox(-28F, 27F, 28F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b50_e", CubeListBuilder.create().texOffs(659, 268).addBox(24F, 27F, 50F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("canto_arco_b50_d", CubeListBuilder.create().texOffs(672, 268).addBox(-28F, 27F, 50F, 4F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("retrovisor_e", CubeListBuilder.create().texOffs(816, 245).addBox(28F, 13F, -30F, 5F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("retrovisor_d", CubeListBuilder.create().texOffs(835, 245).addBox(-33F, 13F, -30F, 5F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("escapamento", CubeListBuilder.create().texOffs(566, 268).addBox(-20F, 41F, 63F, 4F, 2F, 3F), PartPose.ZERO);
		carroceria.addOrReplaceChild("antena", CubeListBuilder.create().texOffs(854, 245).addBox(-0.5F, -6F, 50F, 1F, 6F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("aerofolio", CubeListBuilder.create().texOffs(0, 268).addBox(-24F, -1F, 55F, 48F, 2F, 5F), PartPose.ZERO);
		carroceria.addOrReplaceChild("teto", CubeListBuilder.create().texOffs(614, 0).addBox(-26F, 0F, -21F, 52F, 2F, 79F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a0_e", CubeListBuilder.create().texOffs(861, 245).addBox(25F, 12F, -36F, 1F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a0_d", CubeListBuilder.create().texOffs(872, 245).addBox(-26F, 12F, -36F, 1F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a1_e", CubeListBuilder.create().texOffs(790, 245).addBox(25F, 8F, -32F, 1F, 4F, 5F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a1_d", CubeListBuilder.create().texOffs(803, 245).addBox(-26F, 8F, -32F, 1F, 4F, 5F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a2_e", CubeListBuilder.create().texOffs(883, 245).addBox(25F, 4F, -27F, 1F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a2_d", CubeListBuilder.create().texOffs(894, 245).addBox(-26F, 4F, -27F, 1F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a3_e", CubeListBuilder.create().texOffs(685, 268).addBox(25F, 2F, -23F, 1F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_a3_d", CubeListBuilder.create().texOffs(692, 268).addBox(-26F, 2F, -23F, 1F, 2F, 2F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_b_e", CubeListBuilder.create().texOffs(268, 245).addBox(25F, 2F, 2F, 1F, 14F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_b_d", CubeListBuilder.create().texOffs(279, 245).addBox(-26F, 2F, 2F, 1F, 14F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_c_e", CubeListBuilder.create().texOffs(290, 245).addBox(25F, 2F, 28F, 1F, 14F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_c_d", CubeListBuilder.create().texOffs(301, 245).addBox(-26F, 2F, 28F, 1F, 14F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_d_e", CubeListBuilder.create().texOffs(788, 208).addBox(25F, 2F, 50F, 1F, 14F, 8F), PartPose.ZERO);
		carroceria.addOrReplaceChild("coluna_d_d", CubeListBuilder.create().texOffs(807, 208).addBox(-26F, 2F, 50F, 1F, 14F, 8F), PartPose.ZERO);
		carroceria.addOrReplaceChild("moldura_tras_e", CubeListBuilder.create().texOffs(439, 245).addBox(20F, 2F, 57F, 6F, 14F, 1F), PartPose.ZERO);
		carroceria.addOrReplaceChild("moldura_tras_d", CubeListBuilder.create().texOffs(454, 245).addBox(-26F, 2F, 57F, 6F, 14F, 1F), PartPose.ZERO);
		carroceria.addOrReplaceChild("tampa_tras", CubeListBuilder.create().texOffs(905, 245).addBox(-26F, 12F, 58F, 52F, 4F, 4F), PartPose.ZERO);
		carroceria.addOrReplaceChild("placa_frente", CubeListBuilder.create().texOffs(826, 208).addBox(0F, 0F, 0F, 64F, 20F, 2F), PartPose.offset(-8.0F, 30.0F, -65.25F).withScale(0.25F));
		carroceria.addOrReplaceChild("placa_tras", CubeListBuilder.create().texOffs(0, 245).addBox(0F, 0F, 0F, 64F, 20F, 2F), PartPose.offset(-8.0F, 28.0F, 64.0F).withScale(0.25F));
		PartDefinition vidros = root.addOrReplaceChild("vidros", CubeListBuilder.create(), PartPose.offset(0F, 0F, 0F));
		vidros.addOrReplaceChild("vidro_lateral", CubeListBuilder.create().texOffs(361, 0).addBox(-25F, 2F, -19F, 50F, 14F, 76F), PartPose.ZERO);
		vidros.addOrReplaceChild("parabrisa_1", CubeListBuilder.create().texOffs(133, 245).addBox(-25F, 12F, -36F, 50F, 4F, 17F), PartPose.ZERO);
		vidros.addOrReplaceChild("parabrisa_2", CubeListBuilder.create().texOffs(312, 245).addBox(-25F, 8F, -32F, 50F, 4F, 13F), PartPose.ZERO);
		vidros.addOrReplaceChild("parabrisa_3", CubeListBuilder.create().texOffs(552, 245).addBox(-25F, 4F, -27F, 50F, 4F, 8F), PartPose.ZERO);
		vidros.addOrReplaceChild("parabrisa_4", CubeListBuilder.create().texOffs(227, 268).addBox(-25F, 2F, -23F, 50F, 2F, 4F), PartPose.ZERO);
		vidros.addOrReplaceChild("vigia_tras", CubeListBuilder.create().texOffs(469, 245).addBox(-20F, 2F, 57F, 40F, 14F, 1F), PartPose.ZERO);
		PartDefinition roda_de = root.addOrReplaceChild("roda_de", CubeListBuilder.create(), PartPose.offset(24F, 37F, -40F));
		roda_de.addOrReplaceChild("roda_de_pneu1", CubeListBuilder.create().texOffs(885, 133).addBox(-4F, -7F, -11F, 8F, 14F, 22F), PartPose.ZERO);
		roda_de.addOrReplaceChild("roda_de_pneu2", CubeListBuilder.create().texOffs(946, 133).addBox(-4F, -11F, -7F, 8F, 22F, 14F), PartPose.ZERO);
		roda_de.addOrReplaceChild("roda_de_pneu3", CubeListBuilder.create().texOffs(318, 208).addBox(-4F, -8F, -8F, 8F, 16F, 16F), PartPose.ZERO);
		roda_de.addOrReplaceChild("roda_de_aro", CubeListBuilder.create().texOffs(439, 133).addBox(4F, -11F, -11F, 1F, 22F, 22F, EnumSet.of(Direction.EAST, Direction.WEST)), PartPose.ZERO);
		PartDefinition roda_dd = root.addOrReplaceChild("roda_dd", CubeListBuilder.create(), PartPose.offset(-24F, 37F, -40F));
		roda_dd.addOrReplaceChild("roda_dd_pneu1", CubeListBuilder.create().texOffs(0, 208).addBox(-4F, -7F, -11F, 8F, 14F, 22F), PartPose.ZERO);
		roda_dd.addOrReplaceChild("roda_dd_pneu2", CubeListBuilder.create().texOffs(61, 208).addBox(-4F, -11F, -7F, 8F, 22F, 14F), PartPose.ZERO);
		roda_dd.addOrReplaceChild("roda_dd_pneu3", CubeListBuilder.create().texOffs(367, 208).addBox(-4F, -8F, -8F, 8F, 16F, 16F), PartPose.ZERO);
		roda_dd.addOrReplaceChild("roda_dd_aro", CubeListBuilder.create().texOffs(486, 133).addBox(-5F, -11F, -11F, 1F, 22F, 22F, EnumSet.of(Direction.EAST, Direction.WEST)), PartPose.ZERO);
		PartDefinition roda_te = root.addOrReplaceChild("roda_te", CubeListBuilder.create(), PartPose.offset(24F, 37F, 40F));
		roda_te.addOrReplaceChild("roda_te_pneu1", CubeListBuilder.create().texOffs(106, 208).addBox(-4F, -7F, -11F, 8F, 14F, 22F), PartPose.ZERO);
		roda_te.addOrReplaceChild("roda_te_pneu2", CubeListBuilder.create().texOffs(167, 208).addBox(-4F, -11F, -7F, 8F, 22F, 14F), PartPose.ZERO);
		roda_te.addOrReplaceChild("roda_te_pneu3", CubeListBuilder.create().texOffs(416, 208).addBox(-4F, -8F, -8F, 8F, 16F, 16F), PartPose.ZERO);
		roda_te.addOrReplaceChild("roda_te_aro", CubeListBuilder.create().texOffs(533, 133).addBox(4F, -11F, -11F, 1F, 22F, 22F, EnumSet.of(Direction.EAST, Direction.WEST)), PartPose.ZERO);
		PartDefinition roda_td = root.addOrReplaceChild("roda_td", CubeListBuilder.create(), PartPose.offset(-24F, 37F, 40F));
		roda_td.addOrReplaceChild("roda_td_pneu1", CubeListBuilder.create().texOffs(212, 208).addBox(-4F, -7F, -11F, 8F, 14F, 22F), PartPose.ZERO);
		roda_td.addOrReplaceChild("roda_td_pneu2", CubeListBuilder.create().texOffs(273, 208).addBox(-4F, -11F, -7F, 8F, 22F, 14F), PartPose.ZERO);
		roda_td.addOrReplaceChild("roda_td_pneu3", CubeListBuilder.create().texOffs(465, 208).addBox(-4F, -8F, -8F, 8F, 16F, 16F), PartPose.ZERO);
		roda_td.addOrReplaceChild("roda_td_aro", CubeListBuilder.create().texOffs(580, 133).addBox(-5F, -11F, -11F, 1F, 22F, 22F, EnumSet.of(Direction.EAST, Direction.WEST)), PartPose.ZERO);
		return LayerDefinition.create(mesh, 1024, 512);
	}
}
